document.addEventListener('DOMContentLoaded', async () => {
  const profile = await ProfileManager.getProfile();
  document.getElementById('popup-completion').textContent = ProfileManager.calculateCompletion(profile) + '%';

  let currentDetectedFields = [];
  let cachedDocuments = [];

  // Pre-load documents for file upload detection
  try {
    cachedDocuments = await DocumentManager.getDocuments();
    window.cachedDocuments = cachedDocuments; // Make available to render function
  } catch (err) {
    console.error('Failed to load documents:', err);
  }

  document.getElementById('btn-dashboard').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  document.getElementById('btn-detect').addEventListener('click', async () => {
    showStatus('Scanning page for form fields...', 'success');
    
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.id) {
        showStatus('No active tab found.', 'error');
        return;
      }

      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content/field-detector.js']
      });

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => window.detectJobFields()
      });

      const fields = results[0]?.result || [];
      currentDetectedFields = fields;

      if (fields.length === 0) {
        showStatus('No form fields detected on this page.', 'error');
        document.getElementById('detection-results').classList.add('hidden');
        return;
      }

      renderDetectedFields(fields, profile);
      showStatus(`Detected ${fields.length} fields.`, 'success');

    } catch (err) {
      console.error('Detection error:', err);
      let msg = 'Cannot access this page.';
      if (err.message.includes('chrome://') || err.message.includes('Cannot access')) {
        msg = 'Blocked: Open a real website (e.g., a job application) and try again.';
      }
      showStatus(msg, 'error');
    }
  });

  // Event delegation for "Attach Resume" buttons
    // Event delegation for "Attach Resume" buttons
  document.getElementById('fields-list').addEventListener('click', async (e) => {
    const btn = e.target.closest('.attach-file-btn');
    if (!btn) return;

    const selector = btn.dataset.selector;
    const docId = parseInt(btn.dataset.docId, 10);
    const fileName = btn.dataset.name;
    const mimeType = btn.dataset.type;

    showStatus('Reading local document...', 'success');
    btn.disabled = true;
    btn.textContent = 'Attaching...';

    try {
      // 1. Get the specific document from IndexedDB
      const docs = await DocumentManager.getDocuments();
      const doc = docs.find(d => d.id === docId);
      if (!doc) throw new Error('Document not found in local storage');

      // 2. Read file as ArrayBuffer, then convert to Base64 string (JSON-serializable)
      const arrayBuffer = await doc.fileData.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64String = btoa(binary);

      // 3. Inject autofill engine if not already present
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content/autofill-engine.js']
      });

      // 4. Execute the file attachment hack, passing the Base64 string
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (sel, b64, name, type) => window.attachFileToInput(sel, b64, name, type),
        args: [selector, base64String, fileName, mimeType]
      });

      const result = results[0]?.result;
      if (result && result.success) {
        showStatus(`✅ Successfully attached: ${result.fileName}`, 'success');
        btn.textContent = '✓ Attached';
        btn.classList.remove('btn-primary');
        btn.style.backgroundColor = 'var(--success-color)';
        btn.style.color = 'white';
      } else {
        throw new Error(result?.reason || 'Unknown error');
      }
    } catch (err) {
      console.error('File attachment error:', err);
      showStatus('Failed to attach: ' + err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Retry Attach';
    }
  });
  // Autofill All button handler (for text fields)
  document.getElementById('btn-autofill').addEventListener('click', async () => {
    if (currentDetectedFields.length === 0) {
      showStatus('No fields detected yet. Click "Detect Fields" first.', 'error');
      return;
    }

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content/autofill-engine.js']
      });

      const mappings = FieldMatcher.buildMappings(currentDetectedFields, profile);
      const textMappings = mappings.filter(m => !currentDetectedFields.find(f => f.selector === m.selector && f.isFileUpload));

      if (textMappings.length === 0) {
        showStatus('No matching text fields found to autofill.', 'error');
        return;
      }

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (m) => window.executeAutofill(m),
        args: [textMappings]
      });

      const fillResult = results[0]?.result || { filled: [], failed: [], skipped: [] };
      const msg = `✅ Filled: ${fillResult.filled.length} | ⏭️ Skipped: ${fillResult.skipped.length}`;
      showStatus(msg, 'success');
      updateFieldStatuses(fillResult);

    } catch (err) {
      console.error('Autofill error:', err);
      showStatus('Autofill failed: ' + err.message, 'error');
    }
  });

  function renderDetectedFields(fields, profile) {
    const container = document.getElementById('fields-list');
    container.innerHTML = '';
    document.getElementById('detected-count').textContent = fields.length;
    document.getElementById('detection-results').classList.remove('hidden');

    const mappings = FieldMatcher.buildMappings(fields, profile);
    const matchedSelectors = new Set(mappings.map(m => m.selector));

    fields.forEach(field => {
      const div = document.createElement('div');
      div.className = 'field-item';
      div.dataset.selector = field.selector;
      
      let statusHtml = '';
      let actionHtml = '';

      if (field.isFileUpload) {
        const resumeDoc = cachedDocuments.find(d => d.type === 'resume');
        if (resumeDoc) {
          statusHtml = `<span class="field-status status-pending">Ready</span>`;
          actionHtml = `<button class="btn-sm btn-primary attach-file-btn" data-selector="${field.selector}" data-doc-id="${resumeDoc.id}" data-name="${resumeDoc.name}" data-type="${resumeDoc.mimeType}">Attach (${DocumentManager.formatSize(resumeDoc.size)})</button>`;
        } else {
          statusHtml = `<span class="field-status status-unmatched">No local file</span>`;
          actionHtml = `<a href="#" onclick="chrome.runtime.openOptionsPage(); return false;" style="font-size:0.75rem; color:var(--primary-color); text-decoration:none;">Upload in Dashboard</a>`;
        }
      } else {
        const isMatched = matchedSelectors.has(field.selector);
        statusHtml = `<span class="field-status ${isMatched ? 'status-matched' : 'status-unmatched'}">${isMatched ? '✓ Matched' : '— No match'}</span>`;
      }

      div.innerHTML = `
        <div class="field-info">
          <span class="field-label">${field.label || field.name || (field.isFileUpload ? 'File Upload' : 'Unnamed Field')}</span>
          <span class="field-meta">${field.tagName} ${field.type ? `(${field.type})` : ''}</span>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          ${statusHtml}
          ${actionHtml}
        </div>
      `;
      container.appendChild(div);
    });
  }

  function updateFieldStatuses(result) {
    document.querySelectorAll('.field-item').forEach(item => {
      const label = item.querySelector('.field-label').textContent;
      const statusEl = item.querySelector('.field-status');
      
      if (result.filled.some(f => f.label === label)) {
        statusEl.textContent = '✓ Filled';
        statusEl.className = 'field-status status-matched';
      } else if (result.skipped.some(f => f.label === label)) {
        statusEl.textContent = '⏭️ Skipped';
        statusEl.className = 'field-status status-pending';
      }
    });
  }

  function showStatus(message, type) {
    const el = document.getElementById('popup-status');
    el.textContent = message;
    el.className = `status-message ${type}`;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 4000);
  }
});