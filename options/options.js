document.addEventListener('DOMContentLoaded', async () => {
  // Safety check to ensure DocumentManager loaded correctly
  if (typeof DocumentManager === 'undefined') {
    console.error('DocumentManager is not loaded. Check script order in options.html');
    return;
  }

  let currentProfile = await ProfileManager.getProfile();
  
  const navBtns = document.querySelectorAll('.nav-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.dataset.tab;
      navBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${targetTab}`).classList.add('active');
    });
  });

  updateCompletionUI();
  loadProfileToForms(currentProfile);
  renderEducationList(currentProfile.education || []);
  renderSkillsList(currentProfile.skills || []);
  renderDocuments();

  // Form Submissions
  document.getElementById('form-personal').addEventListener('submit', async (e) => {
    e.preventDefault();
    currentProfile.personal = Object.fromEntries(new FormData(e.target));
    
    const validation = ProfileManager.validateProfile(currentProfile);
    if (!validation.isValid) {
      showValidationErrors(validation.errors);
      return;
    }

    await ProfileManager.saveProfile(currentProfile);
    showNotification('Personal information saved successfully!', 'success');
    updateCompletionUI();
  });

  document.getElementById('form-address').addEventListener('submit', async (e) => {
    e.preventDefault();
    currentProfile.address = Object.fromEntries(new FormData(e.target));
    await ProfileManager.saveProfile(currentProfile);
    showNotification('Address saved!', 'success');
    updateCompletionUI();
  });

  document.getElementById('form-professional').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    currentProfile.professional = {
      currentJobTitle: fd.get('currentJobTitle'), currentCompany: fd.get('currentCompany'),
      totalExperience: fd.get('totalExperience'), relevantExperience: fd.get('relevantExperience'),
      employmentStatus: fd.get('employmentStatus'), employmentStartDate: fd.get('employmentStartDate'),
      noticePeriod: fd.get('noticePeriod'), availabilityToJoin: fd.get('availabilityToJoin'),
      currentSalary: fd.get('currentSalary'), expectedSalary: fd.get('expectedSalary'),
      preferredEmploymentType: fd.get('preferredEmploymentType'), preferredWorkLocation: fd.get('preferredWorkLocation'),
      willingToRelocate: fd.get('willingToRelocate') === 'on', willingToWorkRemotely: fd.get('willingToWorkRemotely') === 'on'
    };
    await ProfileManager.saveProfile(currentProfile);
    showNotification('Professional information saved!', 'success');
    updateCompletionUI();
  });

  document.getElementById('form-additional').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    currentProfile.additional = {
      summary: fd.get('summary'), coverLetter: fd.get('coverLetter'), objective: fd.get('objective'),
      noticePeriodDetails: fd.get('noticePeriodDetails'), workAuthorization: fd.get('workAuthorization'),
      sponsorshipRequired: fd.get('sponsorshipRequired') === 'on', willingToTravel: fd.get('willingToTravel') === 'on',
      notes: fd.get('notes')
    };
    await ProfileManager.saveProfile(currentProfile);
    showNotification('Additional information saved!', 'success');
  });

  // Education Management
  document.getElementById('add-education-btn').addEventListener('click', () => {
    currentProfile.education = currentProfile.education || [];
    currentProfile.education.push({ degree: '', specialization: '', university: '', location: '', startYear: '', graduationYear: '', cgpa: '', level: '' });
    renderEducationList(currentProfile.education);
  });

  document.getElementById('save-education-btn').addEventListener('click', async () => {
    const updatedEducation = Array.from(document.querySelectorAll('.education-item')).map(item => Object.fromEntries(new FormData(item)));
    currentProfile.education = updatedEducation;
    await ProfileManager.saveProfile(currentProfile);
    showNotification('Education records saved!', 'success');
    updateCompletionUI();
  });

  // Event Delegation for removing education
  document.getElementById('education-list').addEventListener('click', async (e) => {
    if (e.target.classList.contains('remove-education-btn')) {
      const index = parseInt(e.target.dataset.index, 10);
      if (confirm('Remove this record?')) {
        let p = await ProfileManager.getProfile();
        p.education.splice(index, 1);
        await ProfileManager.saveProfile(p);
        renderEducationList(p.education);
        updateCompletionUI();
      }
    }
  });

  // Skills Management
  const addSkill = () => {
    const input = document.getElementById('new-skill');
    const skill = input.value.trim();
    if (skill && !currentProfile.skills.includes(skill)) {
      currentProfile.skills.push(skill);
      input.value = '';
      renderSkillsList(currentProfile.skills);
    }
  };
  document.getElementById('add-skill-btn').addEventListener('click', addSkill);
  document.getElementById('new-skill').addEventListener('keypress', (e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } });

  document.getElementById('save-skills-btn').addEventListener('click', async () => {
    await ProfileManager.saveProfile(currentProfile);
    showNotification('Skills saved!', 'success');
    updateCompletionUI();
  });

  // Event Delegation for removing skills
  document.getElementById('skills-list').addEventListener('click', async (e) => {
    if (e.target.classList.contains('remove-skill-btn')) {
      const index = parseInt(e.target.dataset.index, 10);
      let p = await ProfileManager.getProfile();
      p.skills.splice(index, 1);
      await ProfileManager.saveProfile(p);
      renderSkillsList(p.skills);
      updateCompletionUI();
    }
  });

  // Settings
  document.getElementById('export-profile-btn').addEventListener('click', () => ProfileManager.exportProfile());

  document.getElementById('import-profile-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      await ProfileManager.importProfile(file);
      currentProfile = await ProfileManager.getProfile();
      loadProfileToForms(currentProfile);
      renderEducationList(currentProfile.education || []);
      renderSkillsList(currentProfile.skills || []);
      updateCompletionUI();
      showNotification('Profile imported successfully!', 'success');
      e.target.value = '';
    } catch (err) {
      showNotification('Failed to import: ' + err.message, 'error');
    }
  });

  document.getElementById('clear-all-data-btn').addEventListener('click', async () => {
    if (confirm('Clear ALL data? This cannot be undone.')) {
      await chrome.storage.local.clear();
      currentProfile = await ProfileManager.getProfile();
      loadProfileToForms(currentProfile);
      renderEducationList([]);
      renderSkillsList([]);
      updateCompletionUI();
      showNotification('All data cleared.', 'success');
    }
  });

  // Reset section buttons (Event Delegation)
  document.querySelectorAll('.reset-section-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const section = btn.dataset.section;
      if (confirm(`Reset ${section} to default?`)) {
        let p = await ProfileManager.getProfile();
        if (ProfileManager.defaultProfile[section]) {
          p[section] = { ...ProfileManager.defaultProfile[section] };
        }
        await ProfileManager.saveProfile(p);
        loadProfileToForms(p);
        showNotification(`${section} reset.`, 'success');
        updateCompletionUI();
      }
    });
  });

  // ==========================================
  // Document Management (IndexedDB)
  // ==========================================
  async function renderDocuments() {
    const container = document.getElementById('documents-list');
    if (!container) return; 
    
    const docs = await DocumentManager.getDocuments();
    
    if (docs.length === 0) {
      container.innerHTML = '<p class="text-muted">No documents stored yet.</p>';
      return;
    }

    container.innerHTML = '';
    docs.forEach(doc => {
      const div = document.createElement('div');
      div.className = 'document-item';
      const date = new Date(doc.uploadDate).toLocaleDateString();
      const badgeClass = doc.type === 'resume' ? 'badge-resume' : (doc.type === 'cover_letter' ? 'badge-cover_letter' : 'badge-other');
      const typeLabel = doc.type === 'resume' ? 'Resume' : (doc.type === 'cover_letter' ? 'Cover Letter' : 'Other');
      
      div.innerHTML = `
        <div class="doc-info">
          <span class="doc-name">${doc.name}</span>
          <span class="doc-meta">
            <span class="badge ${badgeClass}">${typeLabel}</span> 
            ${DocumentManager.formatSize(doc.size)} • Uploaded ${date}
            ${doc.description ? ` • ${doc.description}` : ''}
          </span>
        </div>
        <div class="doc-actions">
          <button class="btn btn-danger btn-sm delete-doc-btn" data-id="${doc.id}">Delete</button>
        </div>
      `;
      container.appendChild(div);
    });

    // Event delegation for document deletion
    container.addEventListener('click', async (e) => {
      if (e.target.classList.contains('delete-doc-btn')) {
        const id = parseInt(e.target.dataset.id, 10);
        if (confirm('Are you sure you want to delete this document? This cannot be undone.')) {
          await DocumentManager.deleteDocument(id);
          renderDocuments();
          showNotification('Document deleted.', 'success');
        }
      }
    });
  }

  const docUploadForm = document.getElementById('form-document-upload');
  if (docUploadForm) {
    docUploadForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const file = fd.get('file');
      const type = fd.get('type');
      const description = fd.get('description');

      if (!file || file.size === 0) {
        showNotification('Please select a valid file.', 'error');
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        showNotification('File size exceeds 5MB limit.', 'error');
        return;
      }

      try {
        await DocumentManager.addDocument(file, type, description);
        e.target.reset();
        renderDocuments();
        showNotification('Document uploaded and stored locally!', 'success');
      } catch (err) {
        showNotification('Failed to save document: ' + err.message, 'error');
      }
    });
  }
});

// ==========================================
// Helpers
// ==========================================
function showValidationErrors(errors) {
  const el = document.getElementById('notification-area');
  el.innerHTML = '<strong>Validation Errors:</strong><br>' + errors.map(e => '• ' + e).join('<br>');
  el.className = 'notification error';
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 6000);
}

function loadProfileToForms(profile) {
  for (const [key, value] of Object.entries(profile.personal || {})) { const el = document.getElementById(key); if (el) el.value = value; }
  for (const [key, value] of Object.entries(profile.address || {})) { const el = document.getElementById(key === 'line1' ? 'addressLine1' : key === 'line2' ? 'addressLine2' : key); if (el) el.value = value; }
  const prof = profile.professional || {};
  for (const [key, value] of Object.entries(prof)) { const el = document.getElementById(key); if (el) el.type === 'checkbox' ? el.checked = value : el.value = value; }
  const add = profile.additional || {};
  for (const [key, value] of Object.entries(add)) { const el = document.getElementById(key); if (el) el.type === 'checkbox' ? el.checked = value : el.value = value; }
}

function renderEducationList(education) {
  const container = document.getElementById('education-list');
  container.innerHTML = '';
  education.forEach((edu, index) => {
    const div = document.createElement('div');
    div.className = 'education-item';
    // NO INLINE ONCLICK: Uses class and data-index for event delegation
    div.innerHTML = `
      <button type="button" class="remove-btn remove-education-btn" data-index="${index}" title="Remove">×</button>
      <div class="form-grid">
        <div class="form-group"><label>Education Level</label><select name="level"><option value="">Select...</option><option value="High School" ${edu.level==='High School'?'selected':''}>High School</option><option value="Associate" ${edu.level==='Associate'?'selected':''}>Associate</option><option value="Bachelor" ${edu.level==='Bachelor'?'selected':''}>Bachelor's</option><option value="Master" ${edu.level==='Master'?'selected':''}>Master's</option><option value="PhD" ${edu.level==='PhD'?'selected':''}>PhD</option></select></div>
        <div class="form-group"><label>Degree</label><input type="text" name="degree" value="${edu.degree||''}" placeholder="e.g., B.S."></div>
        <div class="form-group"><label>Specialization</label><input type="text" name="specialization" value="${edu.specialization||''}" placeholder="e.g., Computer Science"></div>
        <div class="form-group"><label>University</label><input type="text" name="university" value="${edu.university||''}"></div>
        <div class="form-group"><label>Location</label><input type="text" name="location" value="${edu.location||''}"></div>
        <div class="form-group"><label>Start Year</label><input type="number" name="startYear" value="${edu.startYear||''}" min="1950" max="2099"></div>
        <div class="form-group"><label>Graduation Year</label><input type="number" name="graduationYear" value="${edu.graduationYear||''}" min="1950" max="2099"></div>
        <div class="form-group"><label>CGPA / Percentage</label><input type="text" name="cgpa" value="${edu.cgpa||''}" placeholder="e.g., 3.8"></div>
      </div>`;
    container.appendChild(div);
  });
}

function renderSkillsList(skills) {
  const container = document.getElementById('skills-list');
  container.innerHTML = '';
  skills.forEach((skill, index) => {
    const tag = document.createElement('div');
    tag.className = 'skill-tag';
    // NO INLINE ONCLICK: Uses class and data-index for event delegation
    tag.innerHTML = `${skill} <button type="button" class="remove-skill-btn" data-index="${index}" title="Remove">×</button>`;
    container.appendChild(tag);
  });
}

async function updateCompletionUI() {
  const p = await ProfileManager.getProfile();
  const pct = ProfileManager.calculateCompletion(p);
  document.getElementById('completion-percentage').textContent = pct + '%';
  document.getElementById('overview-completion').textContent = pct + '%';
  document.getElementById('overview-skills').textContent = p.skills ? p.skills.length : 0;
  document.getElementById('overview-education').textContent = p.education ? p.education.length : 0;
}

function showNotification(message, type) {
  const el = document.getElementById('notification-area');
  el.textContent = message;
  el.className = `notification ${type}`;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 3000);
}