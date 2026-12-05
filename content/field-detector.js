// content/field-detector.js
(function() {
  // Prevent multiple injections
  if (window.__jobAutofillDetectorLoaded) return;
  window.__jobAutofillDetectorLoaded = true;

  window.detectJobFields = function() {
    const fields = [];
    // Target common form elements, excluding hidden, buttons, and passwords
    const elements = document.querySelectorAll('input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="password"]), select, textarea');

    elements.forEach((el, index) => {
      // Skip disabled or readonly fields
      if (el.disabled || el.readOnly) return;

      const id = el.id || '';
      const name = el.name || '';
      const type = el.type || (el.tagName.toLowerCase() === 'select' ? 'select' : 'textarea');
      const placeholder = el.placeholder || '';

      // 1. Try to find associated label
      let labelText = '';
      
      // Strategy A: aria-label
      if (el.getAttribute('aria-label')) {
        labelText = el.getAttribute('aria-label');
      } 
      // Strategy B: aria-labelledby
      else if (el.getAttribute('aria-labelledby')) {
        const labelledBy = document.getElementById(el.getAttribute('aria-labelledby'));
        if (labelledBy) labelText = labelledBy.textContent;
      } 
      // Strategy C: <label for="id">
      else if (id) {
        const label = document.querySelector(`label[for="${id}"]`);
        if (label) labelText = label.textContent;
      } 
      // Strategy D: Parent <label>
      else {
        const parentLabel = el.closest('label');
        if (parentLabel) {
          // Clone to remove the input's own text if it's inside the label
          const clone = parentLabel.cloneNode(true);
          const inputInClone = clone.querySelector('input, select, textarea');
          if (inputInClone) inputInClone.remove();
          labelText = clone.textContent;
        }
      }

      // Strategy E: Fallback to placeholder or name
      if (!labelText.trim()) {
        labelText = placeholder || name;
      }

      // Normalize label: lowercase, remove special chars, trim
           // Normalize label: lowercase, remove special chars, trim
      const normalizedLabel = labelText.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
      
      // Check if this is a file input
      const isFileUpload = type === 'file';

      // Only add if we have some identifiable information, OR if it's a file upload
      if (normalizedLabel || name || id || isFileUpload) {
        fields.push({
          index,
          id,
          name,
          type,
          label: labelText.trim(),
          normalizedLabel,
          placeholder,
          tagName: el.tagName.toLowerCase(),
          selector: generateSelector(el),
          isFileUpload: isFileUpload // NEW: Flags this field for special file-handling logic
        });
      }
    });

    return fields;
  };

  // Helper to generate a unique, robust CSS selector for an element
  function generateSelector(el) {
    if (el.id) return `#${el.id}`;
    if (el.name) return `${el.tagName.toLowerCase()}[name="${el.name}"]`;
    
    // Fallback to a path (simplified)
    let path = [];
    let current = el;
    while (current && current.nodeType === Node.ELEMENT_NODE) {
      let selector = current.nodeName.toLowerCase();
      if (current.className) {
        selector += '.' + current.className.split(' ').filter(c => c).join('.');
      }
      path.unshift(selector);
      current = current.parentNode;
      if (path.length > 5) break; // Prevent overly long selectors
    }
    return path.join(' > ');
  }
})();