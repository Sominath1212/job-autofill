// content/autofill-engine.js
(function () {
  if (window.__jobAutofillEngineLoaded) return;
  window.__jobAutofillEngineLoaded = true;
  window.attachFileToInput = function (
    selector,
    base64String,
    fileName,
    mimeType,
  ) {
    try {
      const element = document.querySelector(selector);
      if (!element || element.type !== "file") {
        return { success: false, reason: "File input not found" };
      }

      // 1. Decode Base64 string back to ArrayBuffer
      const binaryString = atob(base64String);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const arrayBuffer = bytes.buffer;

      // 2. Reconstruct the File object
      const blob = new Blob([arrayBuffer], { type: mimeType });
      const file = new File([blob], fileName, { type: mimeType });

      // 3. Use DataTransfer to bypass the readonly .files property
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      element.files = dataTransfer.files;

      // 4. Dispatch events to notify the website (React, Workday, etc.)
      element.dispatchEvent(new Event("change", { bubbles: true }));
      element.dispatchEvent(new Event("input", { bubbles: true }));

      return { success: true, fileName: file.name };
    } catch (err) {
      return { success: false, reason: err.message };
    }
  };
  window.executeAutofill = function (mappings) {
    const results = { filled: [], failed: [], skipped: [] };

    mappings.forEach((mapping) => {
      try {
        const element = document.querySelector(mapping.selector);
        if (!element) {
          results.failed.push({
            label: mapping.label,
            reason: "Element not found",
          });
          return;
        }

        const value = mapping.value;
        if (value === null || value === undefined || value === "") {
          results.skipped.push({ label: mapping.label, reason: "No value" });
          return;
        }

        // Don't overwrite existing values by default
        if (
          element.value &&
          element.value.trim() !== "" &&
          !mapping.overwrite
        ) {
          results.skipped.push({
            label: mapping.label,
            reason: "Already has value",
          });
          return;
        }

        fillElement(element, value, mapping.type);
        results.filled.push({ label: mapping.label, value: value });
      } catch (err) {
        results.failed.push({ label: mapping.label, reason: err.message });
      }
    });

    return results;
  };

    function fillElement(element, value, type) {
    const tagName = element.tagName.toLowerCase();

    if (tagName === 'select') {
      fillSelect(element, value);
    } else if (tagName === 'textarea' || tagName === 'input') {
      if (element.type === 'checkbox' || element.type === 'radio') {
        // Handle string "true" or boolean true
        const boolVal = value === true || value === 'true' || value === 'on';
        element.checked = boolVal;
      } else {
        element.value = value;
      }
    }

    dispatchEvents(element);
  }

  function fillSelect(selectEl, value) {
    const normalizedValue = String(value).toLowerCase().trim();
    let matched = false;

    // Try exact value match first
    for (const option of selectEl.options) {
      if (
        option.value.toLowerCase().trim() === normalizedValue ||
        option.text.toLowerCase().trim() === normalizedValue
      ) {
        selectEl.value = option.value;
        matched = true;
        break;
      }
    }

    // Try partial match if exact fails
    if (!matched) {
      for (const option of selectEl.options) {
        if (
          option.text.toLowerCase().includes(normalizedValue) ||
          normalizedValue.includes(option.text.toLowerCase().trim())
        ) {
          selectEl.value = option.value;
          matched = true;
          break;
        }
      }
    }
  }

  function dispatchEvents(element) {
    // React and other frameworks listen for these
    element.dispatchEvent(new Event("focus", { bubbles: true }));
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    element.dispatchEvent(new Event("blur", { bubbles: true }));

    // Special handling for React's internal state
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    )?.set;
    const nativeTextAreaSetter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      "value",
    )?.set;

    if (element.tagName.toLowerCase() === "input" && nativeInputValueSetter) {
      nativeInputValueSetter.call(element, element.value);
    } else if (
      element.tagName.toLowerCase() === "textarea" &&
      nativeTextAreaSetter
    ) {
      nativeTextAreaSetter.call(element, element.value);
    }

    element.dispatchEvent(new Event("input", { bubbles: true }));
  }
})();
