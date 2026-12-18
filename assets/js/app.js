(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const elements = {
    fileInput: $("fileInput"), uploadPanel: $("uploadPanel"), workspace: $("workspace"),
    sourceImage: $("sourceImage"), stage: $("stage"), imageInfo: $("imageInfo"), toolsAside: $("toolsAside"), canvasColumn: $("canvasColumn"),
    imageNameInfo: $("imageNameInfo"), imageSizeInfo: $("imageSizeInfo"), imageDimensionsInfo: $("imageDimensionsInfo"), chooseImageButton: $("chooseImageButton"),
    closeImageButton: $("closeImageButton"), closeImageModal: $("closeImageModal"),
    confirmCloseImageButton: $("confirmCloseImageButton"),
    pasteImageButton: $("pasteImageButton"), imageUrlInput: $("imageUrlInput"),
    loadImageUrlButton: $("loadImageUrlButton"), uploadStatus: $("uploadStatus"),
    holdToolButton: $("holdToolButton"), cropToolButton: $("cropToolButton"), transformToolButton: $("transformToolButton"), adjustToolButton: $("adjustToolButton"), resizeToolButton: $("resizeToolButton"),
    resizeOptions: $("resizeOptions"), resizeWidthInput: $("resizeWidthInput"), resizeHeightInput: $("resizeHeightInput"),
    applyResizeButton: $("applyResizeButton"), resetResizeButton: $("resetResizeButton"), unitSelect: $("unitSelect"),
    holdOptions: $("holdOptions"), cropOptions: $("cropOptions"), cropSetupOptions: $("cropSetupOptions"), cropActionButtons: $("cropActionButtons"), transformOptions: $("transformOptions"), adjustOptions: $("adjustOptions"),
    optionsTitle: $("optionsTitle"), optionsDescription: $("optionsDescription"), canvasHint: $("canvasHint"),
    fitImageButton: $("fitImageButton"),
    undoButton: $("undoButton"), redoButton: $("redoButton"), exportButton: $("exportButton"),
    aspectRatioSelect: $("aspectRatioSelect"),
    cropRatioWidth: $("cropRatioWidth"), cropRatioHeight: $("cropRatioHeight"),
    resetCropRatioButton: $("resetCropRatioButton"), switchCropRatioButton: $("switchCropRatioButton"),
    newCropButton: $("newCropButton"), applyCropButton: $("applyCropButton"), cancelCropButton: $("cancelCropButton"),
    rotateLeftButton: $("rotateLeftButton"), rotateRightButton: $("rotateRightButton"),
    flipHorizontalButton: $("flipHorizontalButton"), flipVerticalButton: $("flipVerticalButton"),
    resetAdjustButton: $("resetAdjustButton"), exportModal: $("exportModal"),
    formatSelect: $("formatSelect"), qualityRange: $("qualityRange"),
    qualityValue: $("qualityValue"), qualityGroup: $("qualityGroup"),
    fileNameInput: $("fileNameInput"), downloadButton: $("downloadButton"),
    exportNotice: $("exportNotice")
  };

  const adjustmentDefaults = { brightness:100, contrast:100, saturation:100, grayscale:0, sepia:0, blur:0 };
  let adjustments = { ...adjustmentDefaults };
  let cropper = null;
  let originalFileName = "image";
  let objectUrl = null;
  let previewObjectUrl = null;
  let cropSelectionActive = false;
  let flipX = 1;
  let flipY = 1;
  let currentImage = null;
  let activeUnit = "px";
  let resizeAspectRatio = 1;
  let editHistory = [];
  let historyIndex = -1;
  let historySourceBlob = null;
  let activeTool = "hold";

  const adjustmentConfig = [
    ["brightness", "brightnessRange", "brightnessValue", "%"],
    ["contrast", "contrastRange", "contrastValue", "%"],
    ["saturation", "saturationRange", "saturationValue", "%"],
    ["grayscale", "grayscaleRange", "grayscaleValue", "%"],
    ["sepia", "sepiaRange", "sepiaValue", "%"],
    ["blur", "blurRange", "blurValue", "px"]
  ];

  function showToast(message, type = "success") {
    const toast = document.createElement("div");
    toast.className = "toast align-items-center text-bg-" + type + " border-0";
    toast.role = "status";
    toast.innerHTML = '<div class="d-flex"><div class="toast-body"></div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>';
    toast.querySelector(".toast-body").textContent = message;
    $("toastContainer").append(toast);
    const instance = new bootstrap.Toast(toast, { delay: 3200 });
    toast.addEventListener("hidden.bs.toast", () => toast.remove());
    instance.show();
  }

  function truncateFileName(name, maxLength = 20) {
    if (name.length <= maxLength) return name;
    const available = maxLength - 3;
    const prefixLength = Math.ceil(available / 2);
    const suffixLength = Math.floor(available / 2);
    return name.slice(0, prefixLength) + "..." + name.slice(-suffixLength);
  }

  function updateImageInfo() {
    if (!currentImage) return;
    const fileName = currentImage.name || "image";
    elements.imageNameInfo.textContent = truncateFileName(fileName);
    elements.imageNameInfo.title = fileName;
    elements.imageSizeInfo.textContent = formatBytes(currentImage.size);
    elements.imageDimensionsInfo.textContent =
      elements.sourceImage.naturalWidth + " × " + elements.sourceImage.naturalHeight + " px";
  }

  function setEditorEnabled(enabled) {
    [elements.exportButton, elements.rotateLeftButton,
      elements.rotateRightButton, elements.flipHorizontalButton, elements.flipVerticalButton,
      elements.newCropButton, elements.applyCropButton, elements.cancelCropButton,
      elements.resizeWidthInput, elements.resizeHeightInput, elements.applyResizeButton, elements.resetResizeButton].forEach(button => button.disabled = !enabled);
    if (!enabled) {
      elements.undoButton.disabled = true;
      elements.redoButton.disabled = true;
    } else {
      updateHistoryButtons();
    }
  }

  function loadImage(file) {
    if (!file || !file.type.startsWith("image/")) {
      showToast("Please choose a valid image file.", "warning");
      return;
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (previewObjectUrl) { URL.revokeObjectURL(previewObjectUrl); previewObjectUrl = null; }
    if (cropper) { cropper.destroy(); cropper = null; }
    objectUrl = URL.createObjectURL(file);
    currentImage = file;
    originalFileName = file.name.replace(/\.[^.]+$/, "") || "image";
    elements.sourceImage.onload = () => {
      elements.uploadPanel.classList.add("d-none");
      elements.workspace.classList.remove("d-none");
      const width = elements.sourceImage.naturalWidth;
      const height = elements.sourceImage.naturalHeight;
      updateImageInfo();
      elements.fileNameInput.value = originalFileName + "-edited";
      adjustments = { ...adjustmentDefaults };
      updateAdjustmentControls();
      flipX = 1; flipY = 1;
      historySourceBlob = file;
      editHistory = [];
      historyIndex = -1;
      initializeCropper();
      addHistoryEntry();
    };
    elements.sourceImage.onerror = () => showToast("This image could not be opened by your browser.", "danger");
    elements.sourceImage.src = objectUrl;
  }

  function setUploadStatus(message, type = "secondary") {
    elements.uploadStatus.textContent = message;
    elements.uploadStatus.className = "small mt-2 mb-0 text-" + type;
  }

  function loadClipboardImage(blob) {
    if (!blob || !blob.type || !blob.type.startsWith("image/")) {
      setUploadStatus("No image found in the clipboard. Copy an image and try again.", "warning");
      return false;
    }
    const extension = blob.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
    const file = new File([blob], "pasted-image." + extension, { type: blob.type });
    loadImage(file);
    return true;
  }

  async function pasteImageFromClipboard() {
    if (!navigator.clipboard || typeof navigator.clipboard.read !== "function") {
      setUploadStatus("Clipboard access is unavailable. Use Ctrl+V to paste an image.", "warning");
      return;
    }
    elements.pasteImageButton.disabled = true;
    setUploadStatus("Reading clipboard…");
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imageType = item.types.find(type => type.startsWith("image/"));
        if (imageType) {
          const blob = await item.getType(imageType);
          loadClipboardImage(blob);
          return;
        }
      }
      setUploadStatus("No image found in the clipboard. Copy an image and try again.", "warning");
    } catch (error) {
      setUploadStatus("Could not read the clipboard. Allow clipboard access or use Ctrl+V.", "danger");
    } finally {
      elements.pasteImageButton.disabled = false;
    }
  }

  async function loadImageFromUrl() {
    const value = elements.imageUrlInput.value.trim();
    if (!value) {
      setUploadStatus("Enter an image URL first.", "warning");
      elements.imageUrlInput.focus();
      return;
    }

    let url;
    try {
      url = new URL(value);
      if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Unsupported URL");
    } catch {
      setUploadStatus("Enter a valid HTTP or HTTPS image URL.", "warning");
      return;
    }

    elements.loadImageUrlButton.disabled = true;
    setUploadStatus("Loading image from URL…");
    try {
      const response = await fetch(url.href, { mode: "cors" });
      if (!response.ok) throw new Error("Request failed");
      const blob = await response.blob();
      if (!blob.type.startsWith("image/")) throw new Error("Not an image");
      const fileName = decodeURIComponent(url.pathname.split("/").pop() || "image")
        .replace(/[^a-zA-Z0-9._-]+/g, "-");
      const file = new File([blob], fileName.includes(".") ? fileName : fileName + "." + (blob.type.split("/")[1] || "png"), {
        type: blob.type
      });
      loadImage(file);
    } catch (error) {
      setUploadStatus(
        "Could not load this URL. The image host must allow cross-origin (CORS) access.",
        "danger"
      );
    } finally {
      elements.loadImageUrlButton.disabled = false;
    }
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  function initializeCropper() {
    cropper = new Cropper(elements.sourceImage, {
      viewMode: 1, dragMode: "move", autoCrop: false,
      responsive: true, restore: false, background: false,
      guides: true, center: true, highlight: true, movable: true,
      zoomable: true, rotatable: true, scalable: true,
      checkOrientation: true,
      // Cropper creates its visible image asynchronously. Apply CSS filters
      // after that image exists, otherwise restored Adjust values can be
      // correct in the controls but absent from the displayed image.
      ready() {
        applyPreviewFilters();
      }
    });
    cropSelectionActive = false;
    resetCropRatio();
    updateCropButtons();
    applyPreviewFilters();
    setEditorEnabled(true);
    updateResizeUnitLabels();
    loadResizeDimensions();
    setActiveTool("hold");
  }

  function updateCropButtons() {
    elements.newCropButton.classList.toggle("d-none", cropSelectionActive);
    elements.cropSetupOptions.classList.toggle("d-none", !cropSelectionActive);
    elements.cropActionButtons.classList.toggle("d-none", !cropSelectionActive);
    updateCropRatioValidity();
  }

  function isCropRatioValid() {
    const width = Number(elements.cropRatioWidth.value);
    const height = Number(elements.cropRatioHeight.value);
    return elements.cropRatioWidth.value.trim() !== "" &&
      elements.cropRatioHeight.value.trim() !== "" &&
      Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0;
  }

  function getCropAspectRatio() {
    if (!isCropRatioValid()) return NaN;
    return Number(elements.cropRatioWidth.value) / Number(elements.cropRatioHeight.value);
  }

  function updateCropRatioValidity() {
    const valid = isCropRatioValid();
    [elements.cropRatioWidth, elements.cropRatioHeight].forEach(input => {
      input.classList.toggle("is-invalid", !input.value.trim() || !Number.isFinite(Number(input.value)) || Number(input.value) <= 0);
    });
    elements.newCropButton.disabled = !cropper || cropSelectionActive || !valid;
    elements.applyCropButton.disabled = cropSelectionActive && !valid;
    return valid;
  }

  function setCropRatio(width, height, preset = "custom") {
    elements.cropRatioWidth.value = width == null ? "" : String(width);
    elements.cropRatioHeight.value = height == null ? "" : String(height);
    elements.aspectRatioSelect.value = preset;
    if (cropper && cropSelectionActive && isCropRatioValid()) {
      cropper.setAspectRatio(getCropAspectRatio());
      setLargestCropBox();
    }
    updateCropRatioValidity();
  }

  function resetCropRatio() {
    const imageWidth = elements.sourceImage.naturalWidth;
    const imageHeight = elements.sourceImage.naturalHeight;
    const imageRatio = imageWidth / imageHeight;
    const presets = {
      "1:1": [1, 1], "3:2": [3, 2], "2:3": [2, 3],
      "4:3": [4, 3], "3:4": [3, 4], "16:9": [16, 9], "9:16": [9, 16]
    };
    const matchingPreset = Object.entries(presets).find(([, values]) =>
      Math.abs(values[0] / values[1] - imageRatio) < 0.000001
    );

    if (matchingPreset) {
      setCropRatio(...matchingPreset[1], matchingPreset[0]);
    } else {
      setCropRatio(1, imageHeight / imageWidth, "custom");
    }
  }

  function setLargestCropBox() {
    if (!cropper || !cropSelectionActive) return;

    const canvas = cropper.getCanvasData();
    const ratio = getCropAspectRatio();
    let width = canvas.width;
    let height = canvas.height;

    if (Number.isFinite(ratio) && ratio > 0) {
      if (canvas.width / canvas.height > ratio) {
        width = canvas.height * ratio;
      } else {
        height = canvas.width / ratio;
      }
    }

    cropper.setCropBoxData({
      left: canvas.left + (canvas.width - width) / 2,
      top: canvas.top + (canvas.height - height) / 2,
      width,
      height
    });
  }

  function startNewCrop() {
    if (!cropper || cropSelectionActive) return;

    // Recenter the image without changing its rendered size (zoom level).
    // The crop box is created only after the image has been repositioned, so
    // its initial geometry is anchored to the image's new centered position.
    const canvasData = cropper.getCanvasData();
    const containerData = cropper.getContainerData();
    cropper.setCanvasData({
      ...canvasData,
      left: (containerData.width - canvasData.width) / 2,
      top: (containerData.height - canvasData.height) / 2
    });

    cropper.setAspectRatio(getCropAspectRatio());
    cropper.crop();
    cropSelectionActive = true;
    updateCropButtons();
    setLargestCropBox();
    cropper.setDragMode("move");
    elements.stage.classList.add("is-crop-mode");
  }

  function cancelCrop() {
    if (!cropper || !cropSelectionActive) return;
    cropper.clear();
    cropSelectionActive = false;
    updateCropButtons();
    elements.stage.classList.remove("is-crop-mode");
    cropper.setDragMode("move");
  }

  const unitFactors = { px: 1, in: 96, cm: 96 / 2.54, mm: 96 / 25.4 };

  function pixelsToUnit(pixels) {
    return pixels / unitFactors[activeUnit];
  }

  function unitToPixels(value) {
    return value * unitFactors[activeUnit];
  }

  function formatDimension(value) {
    return activeUnit === "px" ? String(Math.round(value)) : String(Number(value.toFixed(2)));
  }

  function updateResizeUnitLabels() {
    document.querySelectorAll(".resize-unit-label").forEach(label => {
      label.textContent = activeUnit;
    });
  }

  function loadResizeDimensions() {
    if (!cropper) return;
    const width = elements.sourceImage.naturalWidth;
    const height = elements.sourceImage.naturalHeight;
    if (!width || !height) return;
    resizeAspectRatio = width / height;
    elements.resizeWidthInput.value = formatDimension(pixelsToUnit(width));
    elements.resizeHeightInput.value = formatDimension(pixelsToUnit(height));
    updateResizeUnitLabels();
    updateResizeValidity();
  }

  function updateResizeValidity() {
    const width = Number(elements.resizeWidthInput.value);
    const height = Number(elements.resizeHeightInput.value);
    const valid = elements.resizeWidthInput.value.trim() !== "" &&
      elements.resizeHeightInput.value.trim() !== "" &&
      Number.isFinite(width) && Number.isFinite(height) &&
      width >= 1 / unitFactors[activeUnit] && height >= 1 / unitFactors[activeUnit];
    elements.resizeWidthInput.classList.toggle("is-invalid", !valid);
    elements.resizeHeightInput.classList.toggle("is-invalid", !valid);
    elements.applyResizeButton.disabled = !cropper || !valid;
    elements.resetResizeButton.disabled = !cropper;
    return valid;
  }

  function updateResizeDimension(changed) {
    const source = changed === "width" ? elements.resizeWidthInput : elements.resizeHeightInput;
    const target = changed === "width" ? elements.resizeHeightInput : elements.resizeWidthInput;
    const value = Number(source.value);
    if (source.value.trim() !== "" && Number.isFinite(value) && value > 0) {
      const nextValue = changed === "width" ? value / resizeAspectRatio : value * resizeAspectRatio;
      target.value = formatDimension(nextValue);
    }
    updateResizeValidity();
  }

  function resetResizeDimensions() {
    loadResizeDimensions();
  }

  function applyResize() {
    if (!cropper || !updateResizeValidity()) return;
    const width = Math.round(unitToPixels(Number(elements.resizeWidthInput.value)));
    const height = Math.round(unitToPixels(Number(elements.resizeHeightInput.value)));
    if (!width || !height || width > 16384 || height > 16384 || width * height > 100000000) {
      showToast("The requested dimensions are too large. Choose smaller dimensions.", "warning");
      return;
    }

    let sourceCanvas;
    try {
      sourceCanvas = cropper.getCroppedCanvas({
        imageSmoothingEnabled: true,
        imageSmoothingQuality: "high",
        maxWidth: 16384,
        maxHeight: 16384
      });
      if (!sourceCanvas) throw new Error("Could not create the image for resizing.");
    } catch (error) {
      showToast(error.message || "Could not resize this image.", "danger");
      return;
    }

    const output = document.createElement("canvas");
    output.width = width;
    output.height = height;
    const context = output.getContext("2d");
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(sourceCanvas, 0, 0, width, height);

    elements.applyResizeButton.disabled = true;
    output.toBlob(blob => {
      if (!blob) {
        updateResizeValidity();
        showToast("Could not resize this image. Try smaller dimensions.", "danger");
        return;
      }

      const nextPreviewUrl = URL.createObjectURL(blob);
      const previousPreviewUrl = previewObjectUrl;
      if (cropper) { cropper.destroy(); cropper = null; }

      elements.sourceImage.onload = () => {
        if (previousPreviewUrl) URL.revokeObjectURL(previousPreviewUrl);
        previewObjectUrl = nextPreviewUrl;
        updateImageInfo();
        initializeCropper();
        setActiveTool("resize");
        loadResizeDimensions();
        addHistoryEntry(blob);
        showToast("Image resized successfully.");
      };
      elements.sourceImage.onerror = () => {
        URL.revokeObjectURL(nextPreviewUrl);
        updateResizeValidity();
        showToast("Could not load the resized image preview.", "danger");
      };
      elements.sourceImage.src = nextPreviewUrl;
    }, "image/png");
  }

  function filterString() {
    return [
      "brightness(" + adjustments.brightness + "%)",
      "contrast(" + adjustments.contrast + "%)",
      "saturate(" + adjustments.saturation + "%)",
      "grayscale(" + adjustments.grayscale + "%)",
      "sepia(" + adjustments.sepia + "%)",
      "blur(" + adjustments.blur + "px)"
    ].join(" ");
  }

  function applyPreviewFilters() {
    const filter = filterString();
    elements.sourceImage.style.filter = filter;
    if (elements.stage) {
      elements.stage.querySelectorAll(".cropper-container img").forEach(image => {
        image.style.filter = filter;
      });
    }
  }

  function updateAdjustmentControls() {
    adjustmentConfig.forEach(([key, inputId, outputId, unit]) => {
      $(inputId).value = adjustments[key];
      $(outputId).value = adjustments[key] + unit;
      $(outputId).textContent = adjustments[key] + unit;
    });
    applyPreviewFilters();
  }

  function resetAdjustments() {
    adjustments = { ...adjustmentDefaults };
    updateAdjustmentControls();
  }

  function updateHistoryButtons() {
    elements.undoButton.disabled = !cropper || historyIndex <= 0;
    elements.redoButton.disabled = !cropper || historyIndex < 0 || historyIndex >= editHistory.length - 1;
  }

  function captureCropperState() {
    if (!cropper) return null;
    const imageData = cropper.getImageData();
    return {
      rotate: imageData.rotate || 0,
      scaleX: imageData.scaleX == null ? 1 : imageData.scaleX,
      scaleY: imageData.scaleY == null ? 1 : imageData.scaleY,
      canvasData: cropper.getCanvasData(),
      cropSelectionActive,
      aspectRatio: getCropAspectRatio(),
      cropRatioWidth: elements.cropRatioWidth.value,
      cropRatioHeight: elements.cropRatioHeight.value,
      cropRatioPreset: elements.aspectRatioSelect.value,
      activeTool,
      cropBoxData: cropSelectionActive ? cropper.getCropBoxData() : null
    };
  }

  function addHistoryEntry(newSourceBlob = null) {
    if (!cropper) return;
    if (newSourceBlob) historySourceBlob = newSourceBlob;
    if (!historySourceBlob) return;

    editHistory = editHistory.slice(0, historyIndex + 1);
    editHistory.push({
      blob: historySourceBlob,
      adjustments: { ...adjustments },
      cropperState: captureCropperState()
    });
    if (editHistory.length > 30) editHistory.shift();
    historyIndex = editHistory.length - 1;
    updateHistoryButtons();
  }

  function recordHistory() {
    // Save the complete Cropper state synchronously. Rasterizing only the
    // current crop box loses image area and transform information.
    addHistoryEntry();
  }

  function applyCropperState(state) {
    if (!cropper || !state) return;

    cropper.rotateTo(state.rotate || 0);
    cropper.scaleX(state.scaleX == null ? 1 : state.scaleX);
    cropper.scaleY(state.scaleY == null ? 1 : state.scaleY);
    if (state.canvasData) cropper.setCanvasData(state.canvasData);

    // Restore the crop controls as well as the cropper geometry so the
    // displayed values always describe the currently restored edit.
    elements.cropRatioWidth.value = state.cropRatioWidth ?? "1";
    elements.cropRatioHeight.value = state.cropRatioHeight ?? "1";
    elements.aspectRatioSelect.value = state.cropRatioPreset || "custom";
    const savedAspectRatio = Number(state.aspectRatio);
    cropper.setAspectRatio(Number.isFinite(savedAspectRatio) && savedAspectRatio > 0
      ? savedAspectRatio
      : NaN);

    cropSelectionActive = Boolean(state.cropSelectionActive);
    if (cropSelectionActive) {
      cropper.crop();
      if (state.cropBoxData) cropper.setCropBoxData(state.cropBoxData);
    } else {
      cropper.clear();
    }
    updateCropButtons();
    updateResizeUnitLabels();
    loadResizeDimensions();
    updateAdjustmentControls();
    elements.stage.classList.toggle("is-crop-mode", cropSelectionActive);
    cropper.setDragMode("move");
  }

  function restoreHistory(index) {
    if (!editHistory[index] || !cropper) return;

    // Undo/Redo restores edit values without changing the currently selected tool.
    const selectedTool = activeTool;
    const entry = editHistory[index];
    const wasRedo = index > historyIndex;
    const previousHistoryIndex = historyIndex;

    elements.undoButton.disabled = true;
    elements.redoButton.disabled = true;

    const finishRestore = () => {
      adjustments = { ...entry.adjustments };
      flipX = entry.cropperState?.scaleX == null ? 1 : entry.cropperState.scaleX;
      flipY = entry.cropperState?.scaleY == null ? 1 : entry.cropperState.scaleY;
      applyCropperState(entry.cropperState);
      updateAdjustmentControls();
      loadResizeDimensions();
      historyIndex = index;
      updateHistoryButtons();
      showToast(wasRedo ? "Redo applied." : "Undo applied.");
    };

    // Most edits (especially Adjust) keep the same source image. Restore
    // their state in-place: reloading the image resets the editor view/tool
    // and can leave the adjustment controls out of sync.
    if (entry.blob === historySourceBlob) {
      finishRestore();
      return;
    }

    const nextUrl = URL.createObjectURL(entry.blob);
    const previousPreviewUrl = previewObjectUrl;
    cropper.destroy();
    cropper = null;
    elements.sourceImage.onload = () => {
      if (previousPreviewUrl) URL.revokeObjectURL(previousPreviewUrl);
      previewObjectUrl = nextUrl;
      historySourceBlob = entry.blob;
      adjustments = { ...entry.adjustments };
      cropSelectionActive = false;
      updateAdjustmentControls();
      updateImageInfo();
      initializeCropper();
      setActiveTool(selectedTool);
      applyCropperState(entry.cropperState);
      historyIndex = index;
      updateHistoryButtons();
      showToast(wasRedo ? "Redo applied." : "Undo applied.");
    };
    elements.sourceImage.onerror = () => {
      URL.revokeObjectURL(nextUrl);
      historyIndex = previousHistoryIndex;
      updateHistoryButtons();
      showToast("Could not restore this edit.", "danger");
    };
    elements.sourceImage.src = nextUrl;
  }

  function undoEdit() {
    if (historyIndex > 0) restoreHistory(historyIndex - 1);
  }

  function redoEdit() {
    if (historyIndex >= 0 && historyIndex < editHistory.length - 1) restoreHistory(historyIndex + 1);
  }

  function getCroppedCanvas() {
    if (!cropper) throw new Error("Load an image before exporting.");
    const canvas = cropper.getCroppedCanvas({
      imageSmoothingEnabled: true,
      imageSmoothingQuality: "high",
      maxWidth: 16384,
      maxHeight: 16384
    });
    if (!canvas) throw new Error("Could not create the edited image.");
    const output = document.createElement("canvas");
    output.width = canvas.width;
    output.height = canvas.height;
    const context = output.getContext("2d");
    context.filter = filterString();
    context.drawImage(canvas, 0, 0);
    context.filter = "none";
    return output;
  }

  elements.undoButton.addEventListener("click", undoEdit);
  elements.redoButton.addEventListener("click", redoEdit);
  elements.chooseImageButton.addEventListener("click", () => elements.fileInput.click());
  elements.pasteImageButton.addEventListener("click", pasteImageFromClipboard);
  elements.loadImageUrlButton.addEventListener("click", loadImageFromUrl);
  elements.imageUrlInput.addEventListener("keydown", event => {
    if (event.key === "Enter") loadImageFromUrl();
  });

  document.addEventListener("paste", event => {
    if (elements.uploadPanel.classList.contains("d-none")) return;
    const items = event.clipboardData && event.clipboardData.items;
    if (!items) return;
    for (const item of items) {
      if (item.type && item.type.startsWith("image/")) {
        const blob = item.getAsFile();
        if (blob) {
          event.preventDefault();
          loadClipboardImage(blob);
          break;
        }
      }
    }
  });
  elements.fileInput.addEventListener("change", event => {
    const file = event.target.files && event.target.files[0];
    if (file) loadImage(file);
    event.target.value = "";
  });

  ["dragenter", "dragover"].forEach(name => elements.uploadPanel.addEventListener(name, event => {
    event.preventDefault(); elements.uploadPanel.classList.add("is-dragover");
  }));
  ["dragleave", "drop"].forEach(name => elements.uploadPanel.addEventListener(name, event => {
    event.preventDefault(); elements.uploadPanel.classList.remove("is-dragover");
  }));
  elements.uploadPanel.addEventListener("drop", event => {
    const file = event.dataTransfer.files && event.dataTransfer.files[0];
    if (file) loadImage(file);
  });

  function setActiveTool(tool) {
    activeTool = tool;
    const tools = {
      hold: { button: elements.holdToolButton, panel: elements.holdOptions, title: "Hold", description: "Click and hold the image, then drag to move around the canvas.", hint: '<i class="bi bi-hand-index-thumb me-1"></i>Click and drag to pan · Scroll to zoom' },
      crop: { button: elements.cropToolButton, panel: elements.cropOptions, title: "Crop", description: "Choose a crop ratio and adjust the crop frame. You can also drag the image to reposition it.", hint: '<i class="bi bi-crop me-1"></i>Drag the crop frame to resize or move it · Drag outside the frame to pan' },
      transform: { button: elements.transformToolButton, panel: elements.transformOptions, title: "Transform", description: "Rotate or flip the image in the preview.", hint: '<i class="bi bi-arrow-repeat me-1"></i>Rotate or flip the image' },
      adjust: { button: elements.adjustToolButton, panel: elements.adjustOptions, title: "Adjust", description: "Fine-tune the image appearance. You can drag the image to reposition it at any time.", hint: '<i class="bi bi-hand-index-thumb me-1"></i>Click and drag to pan · Adjustments are previewed live' },
      resize: { button: elements.resizeToolButton, panel: elements.resizeOptions, title: "Resize", description: "Change the image dimensions while keeping its original aspect ratio.", hint: '<i class="bi bi-arrows-angle-expand me-1"></i>Resize the image while preserving its aspect ratio' }
    };
    if (tool !== "crop" && cropSelectionActive) {
      cancelCrop();
    }
    Object.entries(tools).forEach(([key, item]) => {
      const active = key === tool;
      item.button.classList.toggle("btn-primary", active);
      item.button.classList.toggle("btn-outline-secondary", !active);
      item.button.setAttribute("aria-pressed", String(active));
      item.panel.classList.toggle("d-none", !active);
    });
    const showOptions = tool !== "hold";
    elements.toolsAside.classList.toggle("d-none", !showOptions);
    elements.canvasColumn.classList.toggle("col-lg-9", showOptions);
    elements.canvasColumn.classList.toggle("col-lg-12", !showOptions);
    const selected = tools[tool];
    elements.optionsTitle.textContent = selected.title;
    elements.optionsDescription.textContent = selected.description;
    elements.canvasHint.innerHTML = selected.hint;
    if (cropper) cropper.setDragMode("move");
    elements.stage.classList.toggle("is-pan-mode", tool === "hold");
    elements.stage.classList.toggle("is-crop-mode", tool === "crop" && cropSelectionActive);
  }

  [elements.holdToolButton, elements.cropToolButton, elements.transformToolButton, elements.adjustToolButton, elements.resizeToolButton].forEach(button => {
    button.addEventListener("click", () => setActiveTool(button.dataset.tool));
  });
  elements.resizeToolButton.addEventListener("click", () => {
    setActiveTool("resize");
    loadResizeDimensions();
  });
  [elements.resizeWidthInput, elements.resizeHeightInput].forEach((input, index) => {
    input.addEventListener("input", () => updateResizeDimension(index === 0 ? "width" : "height"));
    input.addEventListener("change", () => {
      if (input.value.trim() === "" || !Number.isFinite(Number(input.value)) || Number(input.value) <= 0) {
        loadResizeDimensions();
      }
      updateResizeValidity();
    });
  });
  elements.applyResizeButton.addEventListener("click", applyResize);
  elements.resetResizeButton.addEventListener("click", resetResizeDimensions);
  elements.unitSelect.addEventListener("change", () => {
    activeUnit = elements.unitSelect.value;
    updateResizeUnitLabels();
    if (cropper) loadResizeDimensions();
  });

  elements.fitImageButton.addEventListener("click", () => {
    if (cropper) { cropper.reset(); showToast("Image fitted to the preview area."); }
  });

  elements.aspectRatioSelect.addEventListener("change", () => {
    const preset = elements.aspectRatioSelect.value;
    const presets = {
      "1:1": [1, 1], "3:2": [3, 2], "2:3": [2, 3],
      "4:3": [4, 3], "3:4": [3, 4], "16:9": [16, 9], "9:16": [9, 16]
    };

    if (presets[preset]) {
      setCropRatio(...presets[preset], preset);
    } else if (preset === "custom") {
      if (cropper && cropSelectionActive && isCropRatioValid()) {
        cropper.setAspectRatio(getCropAspectRatio());
        setLargestCropBox();
      }
      updateCropRatioValidity();
    }
  });
  [elements.cropRatioWidth, elements.cropRatioHeight].forEach(input => {
    input.addEventListener("input", () => {
      elements.aspectRatioSelect.value = "custom";
      if (isCropRatioValid() && cropper && cropSelectionActive) {
        cropper.setAspectRatio(getCropAspectRatio());
        setLargestCropBox();
      }
      updateCropRatioValidity();
    });
    input.addEventListener("change", () => {
      if (input.value.trim() === "" || !Number.isFinite(Number(input.value)) || Number(input.value) <= 0) {
        input.value = "1";
        elements.aspectRatioSelect.value = "custom";
        if (cropper && cropSelectionActive && isCropRatioValid()) {
          cropper.setAspectRatio(getCropAspectRatio());
          setLargestCropBox();
        }
      }
      updateCropRatioValidity();
    });
  });
  elements.resetCropRatioButton.addEventListener("click", resetCropRatio);
  elements.switchCropRatioButton.addEventListener("click", () => {
    const width = elements.cropRatioWidth.value;
    const height = elements.cropRatioHeight.value;
    setCropRatio(height, width, "custom");
  });
  elements.newCropButton.addEventListener("click", startNewCrop);
  elements.cancelCropButton.addEventListener("click", cancelCrop);
  elements.rotateLeftButton.addEventListener("click", () => { if (cropper) { cropper.rotate(-90); recordHistory(); } });
  elements.rotateRightButton.addEventListener("click", () => { if (cropper) { cropper.rotate(90); recordHistory(); } });
  elements.flipHorizontalButton.addEventListener("click", () => {
    if (!cropper) return; flipX *= -1; cropper.scaleX(flipX); recordHistory();
  });
  elements.flipVerticalButton.addEventListener("click", () => {
    if (!cropper) return; flipY *= -1; cropper.scaleY(flipY); recordHistory();
  });
  elements.applyCropButton.addEventListener("click", () => {
    if (!cropper || !cropSelectionActive) return;

    let canvas;
    try {
      canvas = cropper.getCroppedCanvas({
        imageSmoothingEnabled: true,
        imageSmoothingQuality: "high",
        maxWidth: 16384,
        maxHeight: 16384
      });
    } catch (error) {
      showToast(error.message || "Could not crop this image.", "danger");
      return;
    }

    if (!canvas) {
      showToast("Could not crop this image.", "danger");
      return;
    }

    elements.applyCropButton.disabled = true;
    canvas.toBlob(blob => {
      if (!blob) {
        elements.applyCropButton.disabled = false;
        showToast("Could not apply the crop. Try a smaller image.", "danger");
        return;
      }

      const nextPreviewUrl = URL.createObjectURL(blob);
      const previousPreviewUrl = previewObjectUrl;
      if (cropper) { cropper.destroy(); cropper = null; }

      elements.sourceImage.onload = () => {
        if (previousPreviewUrl) URL.revokeObjectURL(previousPreviewUrl);
        previewObjectUrl = nextPreviewUrl;
        updateImageInfo();
        initializeCropper();
        setActiveTool("crop");
        addHistoryEntry(blob);
        showToast("Crop applied to the preview.");
      };
      elements.sourceImage.onerror = () => {
        URL.revokeObjectURL(nextPreviewUrl);
        cropSelectionActive = true;
        updateCropButtons();
        elements.applyCropButton.disabled = false;
        showToast("Could not load the cropped image preview.", "danger");
      };
      elements.sourceImage.src = nextPreviewUrl;
    }, "image/png");
  });

  adjustmentConfig.forEach(([key, inputId, outputId, unit]) => {
    $(inputId).addEventListener("input", event => {
      adjustments[key] = Number(event.target.value);
      $(outputId).textContent = adjustments[key] + unit;
      applyPreviewFilters();
    });
    $(inputId).addEventListener("change", recordHistory);
  });
  elements.resetAdjustButton.addEventListener("click", () => {
    resetAdjustments();
    recordHistory();
  });

  function closeCurrentImage() {
    if (cropper) {
      cropper.destroy();
      cropper = null;
    }

    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
    }

    elements.sourceImage.onload = null;
    elements.sourceImage.onerror = null;
    elements.sourceImage.removeAttribute("src");
    elements.fileInput.value = "";
    elements.imageUrlInput.value = "";
    elements.imageNameInfo.textContent = "";
    elements.imageNameInfo.removeAttribute("title");
    elements.imageSizeInfo.textContent = "";
    elements.imageDimensionsInfo.textContent = "";
    elements.uploadPanel.classList.remove("d-none");
    elements.workspace.classList.add("d-none");
    elements.uploadStatus.textContent = "You can also press Ctrl+V to paste an image.";
    elements.uploadStatus.className = "small text-body-secondary mt-2 mb-0";

    adjustments = { ...adjustmentDefaults };
    editHistory = [];
    historyIndex = -1;
    updateHistoryButtons();
    flipX = 1;
    flipY = 1;
    cropSelectionActive = false;
    currentImage = null;
    originalFileName = "image";
    updateAdjustmentControls();
    setEditorEnabled(false);
    setActiveTool("hold");
  }

  const closeImageModal = new bootstrap.Modal(elements.closeImageModal);
  elements.closeImageButton.addEventListener("click", () => closeImageModal.show());
  elements.confirmCloseImageButton.addEventListener("click", () => {
    closeCurrentImage();
    closeImageModal.hide();
  });

  const exportModal = new bootstrap.Modal(elements.exportModal);
  elements.exportButton.addEventListener("click", () => {
    if (!cropper) return;
    updateQualityVisibility();
    elements.exportNotice.textContent = "";
    exportModal.show();
  });
  function updateQualityVisibility() {
    const format = elements.formatSelect.value;
    elements.qualityGroup.classList.toggle("d-none", format === "image/png");
  }
  elements.formatSelect.addEventListener("change", updateQualityVisibility);
  elements.qualityRange.addEventListener("input", () => {
    elements.qualityValue.textContent = elements.qualityRange.value + "%";
  });

  elements.downloadButton.addEventListener("click", () => {
    try {
      const format = elements.formatSelect.value;
      const quality = Number(elements.qualityRange.value) / 100;
      const canvas = getCroppedCanvas();
      canvas.toBlob(blob => {
        if (!blob) {
          showToast("Export failed. Try another format or a smaller image.", "danger");
          return;
        }
        let extension = format.split("/")[1];
        let actualBlob = blob;
        if (blob.type !== format) {
          extension = "png";
          elements.exportNotice.textContent = "This browser does not support the selected format. The image was exported as PNG instead.";
        }
        const name = (elements.fileNameInput.value.trim() || "edited-image").replace(/[\\/:*?"<>|]+/g, "-");
        const url = URL.createObjectURL(actualBlob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = name + "." + extension;
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast("Image exported successfully.");
      }, format, format === "image/png" ? undefined : quality);
    } catch (error) {
      console.error(error);
      showToast(error.message || "Could not export this image.", "danger");
    }
  });

  window.addEventListener("beforeunload", () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
  });
})();