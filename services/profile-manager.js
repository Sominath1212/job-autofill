const ProfileManager = {
  defaultProfile: {
    personal: { 
      firstName: "", middleName: "", lastName: "", fullName: "", email: "", phone: "", alternatePhone: "", dob: "", gender: "", nationality: "", currentLocation: "", linkedin: "", github: "", portfolio: "",
      portalPassword: "" // NEW: For job portal account creation
    },
    address: { line1: "", line2: "", line3: "", city: "", state: "", country: "", zip: "" },
    professional: { currentJobTitle: "", currentCompany: "", totalExperience: "", relevantExperience: "", employmentStatus: "", employmentStartDate: "", noticePeriod: "", availabilityToJoin: "", currentSalary: "", expectedSalary: "", preferredEmploymentType: "", preferredWorkLocation: "", willingToRelocate: false, willingToWorkRemotely: false },
    education: [],
    skills: [],
    additional: { 
      summary: "", coverLetter: "", objective: "", noticePeriodDetails: "", workAuthorization: "", sponsorshipRequired: false, willingToTravel: false, notes: "",
      consentToProcessing: true // NEW: Defaults to true for job application consents
    }
  },

  async getProfile() {
    let profile = await StorageService.get('userProfile');
    if (!profile) {
      profile = JSON.parse(JSON.stringify(this.defaultProfile));
      await this.saveProfile(profile);
    }
    return profile;
  },

  async saveProfile(profile) {
    await StorageService.set('userProfile', profile);
  },

  validateProfile(profile) {
    const errors = [];
    const p = profile.personal || {};
    
    if (!p.firstName || p.firstName.trim() === '') errors.push("First Name is required.");
    if (!p.lastName || p.lastName.trim() === '') errors.push("Last Name is required.");
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!p.email || !emailRegex.test(p.email)) errors.push("A valid Email Address is required.");
    
    const phoneRegex = /^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/;
    if (!p.phone || !phoneRegex.test(p.phone.replace(/\s/g, ''))) {
      errors.push("A valid Primary Phone number is required (e.g., +1-555-0198).");
    }

    return { isValid: errors.length === 0, errors };
  },

  calculateCompletion(profile) {
    const requiredFields = ['personal.firstName', 'personal.lastName', 'personal.email', 'personal.phone', 'address.city', 'address.country', 'professional.currentJobTitle', 'professional.totalExperience'];
    let filled = 0;
    let total = requiredFields.length;

    for (const field of requiredFields) {
      const keys = field.split('.');
      let value = profile;
      for (const key of keys) value = value ? value[key] : undefined;
      if (value && value.toString().trim() !== '') filled++;
    }
    
    if (profile.education && profile.education.length > 0) filled += 0.5;
    if (profile.skills && profile.skills.length > 0) filled += 0.5;
    total += 1;

    return Math.min(100, Math.round((filled / total) * 100));
  },

  async exportProfile() {
    const profile = await this.getProfile();
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(profile, null, 2));
    const anchor = document.createElement('a');
    anchor.href = dataStr;
    anchor.download = `job_autofill_profile_${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  },

  async importProfile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const imported = JSON.parse(event.target.result);
          // Basic schema validation
          if (!imported.personal || !imported.address || !imported.professional) {
            reject(new Error("Invalid profile format: Missing required sections."));
            return;
          }
          
          // Merge with default to ensure new fields in future updates don't break
          const mergedProfile = {
            ...this.defaultProfile,
            ...imported,
            personal: { ...this.defaultProfile.personal, ...imported.personal },
            address: { ...this.defaultProfile.address, ...imported.address },
            professional: { ...this.defaultProfile.professional, ...imported.professional },
            additional: { ...this.defaultProfile.additional, ...(imported.additional || {}) }
          };

          const validation = this.validateProfile(mergedProfile);
          if (!validation.isValid) {
            reject(new Error("Imported data failed validation: " + validation.errors.join(" ")));
            return;
          }

          await this.saveProfile(mergedProfile);
          resolve(mergedProfile);
        } catch (e) {
          reject(new Error("Failed to parse JSON. Ensure it is a valid profile export."));
        }
      };
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsText(file);
    });
  }
};