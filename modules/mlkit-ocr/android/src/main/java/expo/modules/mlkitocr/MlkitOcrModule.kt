package expo.modules.mlkitocr

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.graphics.Rect
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.util.UUID
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlin.math.max
import kotlin.math.roundToInt

internal class ImageDecodeException(uri: String) :
  CodedException("ERR_OCR_IMAGE_DECODE", "Unable to decode image at $uri", null)

internal class RecognitionFailedException(cause: Throwable?) :
  CodedException("ERR_OCR_RECOGNITION", "Text recognition failed", cause)

/** Normalised crop rectangle, every value in 0..1 relative to the upright image. */
class CropRect : Record {
  @Field var x: Double = 0.0
  @Field var y: Double = 0.0
  @Field var width: Double = 1.0
  @Field var height: Double = 1.0
}

class PreprocessOptions : Record {
  @Field var maxDimension: Int = 2400
  @Field var enhanceContrast: Boolean = true
  @Field var grayscale: Boolean = true
  @Field var crop: CropRect? = null
  @Field var quality: Int = 92
}

/**
 * On-device OCR with Google ML Kit (bundled Latin model, works offline) plus the image
 * preparation a nutrition table needs before it is read: EXIF orientation, downscale,
 * optional crop, grayscale and an auto-levels contrast stretch.
 */
class MlkitOcrModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val recognizer by lazy { TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS) }

  override fun definition() = ModuleDefinition {
    Name("MlkitOcr")

    Constant("isAvailable") { true }

    AsyncFunction("preprocess") Coroutine { uri: String, options: PreprocessOptions ->
      withContext(Dispatchers.IO) { preprocessImage(uri, options) }
    }

    AsyncFunction("recognize") Coroutine { uri: String ->
      recognizeText(uri)
    }

    OnDestroy {
      runCatching { recognizer.close() }
    }
  }

  private fun parseUri(uri: String): Uri =
    if (uri.startsWith("/")) Uri.fromFile(File(uri)) else Uri.parse(uri)

  private fun readOrientation(uri: Uri): Int = runCatching {
    context.contentResolver.openInputStream(uri)?.use { stream ->
      ExifInterface(stream).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
    } ?: ExifInterface.ORIENTATION_NORMAL
  }.getOrDefault(ExifInterface.ORIENTATION_NORMAL)

  private fun decodeSampled(uri: Uri, maxDimension: Int): Bitmap {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) throw ImageDecodeException(uri.toString())

    var sample = 1
    val longest = max(bounds.outWidth, bounds.outHeight)
    while (longest / (sample * 2) >= maxDimension) sample *= 2

    val opts = BitmapFactory.Options().apply {
      inSampleSize = sample
      inPreferredConfig = Bitmap.Config.ARGB_8888
    }
    return context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, opts) }
      ?: throw ImageDecodeException(uri.toString())
  }

  private fun applyOrientation(source: Bitmap, orientation: Int): Bitmap {
    val matrix = Matrix()
    when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
      ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
      ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.postScale(-1f, 1f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.postScale(1f, -1f)
      ExifInterface.ORIENTATION_TRANSPOSE -> { matrix.postRotate(90f); matrix.postScale(-1f, 1f) }
      ExifInterface.ORIENTATION_TRANSVERSE -> { matrix.postRotate(270f); matrix.postScale(-1f, 1f) }
      else -> return source
    }
    val rotated = Bitmap.createBitmap(source, 0, 0, source.width, source.height, matrix, true)
    if (rotated != source) source.recycle()
    return rotated
  }

  private fun scaleDown(source: Bitmap, maxDimension: Int): Bitmap {
    val longest = max(source.width, source.height)
    if (longest <= maxDimension) return source
    val ratio = maxDimension.toDouble() / longest
    val scaled = Bitmap.createScaledBitmap(
      source,
      (source.width * ratio).roundToInt().coerceAtLeast(1),
      (source.height * ratio).roundToInt().coerceAtLeast(1),
      true
    )
    if (scaled != source) source.recycle()
    return scaled
  }

  private fun cropTo(source: Bitmap, crop: CropRect?): Bitmap {
    if (crop == null) return source
    val x = (crop.x.coerceIn(0.0, 1.0) * source.width).roundToInt()
    val y = (crop.y.coerceIn(0.0, 1.0) * source.height).roundToInt()
    val w = (crop.width.coerceIn(0.0, 1.0) * source.width).roundToInt().coerceAtMost(source.width - x)
    val h = (crop.height.coerceIn(0.0, 1.0) * source.height).roundToInt().coerceAtMost(source.height - y)
    if (w < 16 || h < 16) return source
    val cropped = Bitmap.createBitmap(source, x, y, w, h)
    if (cropped != source) source.recycle()
    return cropped
  }

  /**
   * Grayscale + auto levels: luminance histogram, clip the darkest and brightest 1%,
   * stretch the rest linearly to 0..255. Printed labels on glossy or tinted packaging
   * gain a lot of separation from this, and nothing about the glyph shapes changes.
   */
  private fun enhance(source: Bitmap, grayscale: Boolean, stretch: Boolean): Bitmap {
    if (!grayscale && !stretch) return source
    val width = source.width
    val height = source.height
    val pixels = IntArray(width * height)
    source.getPixels(pixels, 0, width, 0, 0, width, height)

    val luminance = IntArray(pixels.size)
    val histogram = IntArray(256)
    for (i in pixels.indices) {
      val c = pixels[i]
      val r = (c shr 16) and 0xFF
      val g = (c shr 8) and 0xFF
      val b = c and 0xFF
      val l = ((r * 299 + g * 587 + b * 114) / 1000).coerceIn(0, 255)
      luminance[i] = l
      histogram[l]++
    }

    var low = 0
    var high = 255
    if (stretch) {
      val clip = (pixels.size * 0.01).toInt()
      var acc = 0
      while (low < 255 && acc + histogram[low] <= clip) { acc += histogram[low]; low++ }
      acc = 0
      while (high > 0 && acc + histogram[high] <= clip) { acc += histogram[high]; high-- }
      if (high - low < 32) { low = 0; high = 255 }
    }
    val range = (high - low).coerceAtLeast(1).toDouble()

    for (i in pixels.indices) {
      val alpha = pixels[i] and -0x1000000
      if (grayscale) {
        val v = (((luminance[i] - low) / range) * 255.0).roundToInt().coerceIn(0, 255)
        pixels[i] = alpha or (v shl 16) or (v shl 8) or v
      } else {
        val c = pixels[i]
        val r = ((((c shr 16) and 0xFF) - low) / range * 255.0).roundToInt().coerceIn(0, 255)
        val g = ((((c shr 8) and 0xFF) - low) / range * 255.0).roundToInt().coerceIn(0, 255)
        val b = (((c and 0xFF) - low) / range * 255.0).roundToInt().coerceIn(0, 255)
        pixels[i] = alpha or (r shl 16) or (g shl 8) or b
      }
    }
    val out = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    out.setPixels(pixels, 0, width, 0, 0, width, height)
    source.recycle()
    return out
  }

  private fun preprocessImage(uri: String, options: PreprocessOptions): Map<String, Any> {
    val parsed = parseUri(uri)
    val maxDimension = options.maxDimension.coerceIn(640, 4096)
    var bitmap = decodeSampled(parsed, maxDimension)
    bitmap = applyOrientation(bitmap, readOrientation(parsed))
    bitmap = scaleDown(bitmap, maxDimension)
    bitmap = cropTo(bitmap, options.crop)
    bitmap = enhance(bitmap, options.grayscale, options.enhanceContrast)

    val dir = File(context.cacheDir, "ocr").apply { mkdirs() }
    val file = File(dir, "ocr-${UUID.randomUUID()}.jpg")
    FileOutputStream(file).use { bitmap.compress(Bitmap.CompressFormat.JPEG, options.quality.coerceIn(50, 100), it) }
    val result = mapOf(
      "uri" to Uri.fromFile(file).toString(),
      "width" to bitmap.width,
      "height" to bitmap.height
    )
    bitmap.recycle()
    return result
  }

  private fun rectToMap(rect: Rect?): Map<String, Int>? = rect?.let {
    mapOf("x" to it.left, "y" to it.top, "width" to it.width(), "height" to it.height())
  }

  private suspend fun recognizeText(uri: String): Map<String, Any?> {
    val image = withContext(Dispatchers.IO) {
      runCatching { InputImage.fromFilePath(context, parseUri(uri)) }
        .getOrElse { throw ImageDecodeException(uri) }
    }
    val text: Text = suspendCancellableCoroutine { cont ->
      recognizer.process(image)
        .addOnSuccessListener { cont.resume(it) }
        .addOnFailureListener { cont.resumeWithException(RecognitionFailedException(it)) }
    }
    val blocks = text.textBlocks.map { block ->
      mapOf(
        "text" to block.text,
        "frame" to rectToMap(block.boundingBox),
        "lines" to block.lines.map { line ->
          mapOf(
            "text" to line.text,
            "frame" to rectToMap(line.boundingBox),
            "angle" to line.angle.toDouble(),
            "confidence" to line.confidence.toDouble(),
            "elements" to line.elements.map { element ->
              mapOf(
                "text" to element.text,
                "frame" to rectToMap(element.boundingBox),
                "confidence" to element.confidence.toDouble()
              )
            }
          )
        }
      )
    }
    return mapOf(
      "text" to text.text,
      "width" to image.width,
      "height" to image.height,
      "rotation" to image.rotationDegrees,
      "blocks" to blocks
    )
  }
}
