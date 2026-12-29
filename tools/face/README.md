The face models and what runs them, for `src/avatar/facerun.ts`. All under the Apache License 2.0, from Google.

- `find.tflite`, `points.tflite`, `expression.tflite`: MediaPipe Face Landmarker (float16, version 1), taken out of `face_landmarker.task`.
- `person.tflite`: MediaPipe Selfie Segmenter (float16). Its last layer, an operation only MediaPipe has, is written as the ordinary TensorFlow Lite one (`TRANSPOSE_CONV`); the answers are the same.
- `tflite.js`, `tflite_web_api_cc*.js|wasm`: TensorFlow Lite for the web, from `@tensorflow/tfjs-tflite` 0.0.1-alpha.10 (one stray `exports` line taken off the end of `tflite.js`).
