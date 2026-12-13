# Image Editor

A client-side image editor built with HTML, CSS, JavaScript and Bootstrap 5.

## Features

- Open an image from your device or drag and drop it into the editor.
- Crop freely or lock the crop area to common aspect ratios.
- Rotate and flip the image.
- Adjust brightness, contrast, saturation, grayscale, sepia and blur.
- Export to PNG, JPEG, WebP and AVIF when the browser supports it.
- Image processing happens locally in the browser; the app does not upload images.

## Run

Open `index.html` in a modern browser. For local development, you can also serve this folder with any static HTTP server.

## Project structure

```text
ImageEditor/
├── index.html
├── README.md
└── assets/
    ├── css/
    │   └── app.css
    └── js/
        └── app.js
```

## Libraries

The page loads these libraries from public CDNs:

- [Bootstrap 5.3](https://getbootstrap.com/)
- [Bootstrap Icons](https://icons.getbootstrap.com/)
- [Cropper.js 1.6](https://fengyuanchen.github.io/cropperjs/)

An internet connection is required to load CDN-hosted dependencies.