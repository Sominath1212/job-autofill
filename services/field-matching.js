// services/field-matching.js
const FieldMatcher = {
  synonyms: {
    'firstName': ['firstname', 'given name', 'first', 'local given name', 'given name s'],
    'lastName': ['lastname', 'family name', 'surname', 'last', 'local family name'],
    'fullName': ['fullname', 'name', 'preferred name'],
    'email': ['email address', 'e-mail', 'mail'],
    'phone': ['phone number', 'mobile', 'mobile number', 'telephone', 'tel', 'contact number'],
    'linkedin': ['linkedin url', 'linkedin profile'],
    'github': ['github url', 'github profile'],
    'portfolio': ['portfolio website', 'website', 'personal website'],
    'currentJobTitle': ['job title', 'title', 'position', 'current role'],
    'currentCompany': ['company', 'employer', 'current employer', 'organization'],
    'totalExperience': ['years of experience', 'experience', 'total years'],
    'expectedSalary': ['expected ctc', 'salary expectation', 'desired salary'],
    'currentSalary': ['current ctc', 'present salary'],
    'noticePeriod': ['notice period days'],
    'addressLine1': ['address line 1', 'address1', 'street address', 'address 1', 'street 1', 'address line 1 local'],
    'addressLine2': ['address line 2', 'address2', 'address 2', 'street 2', 'apartment', 'suite', 'unit', 'address line 2 local'],
    'addressLine3': ['address line 3', 'address3', 'address 3', 'street 3', 'address line 3 local'],
    'city': ['town', 'city local', 'city'],
    'state': ['province', 'region', 'state local', 'state', 'country region'],
    'country': ['nation', 'country local', 'country'],
    'zip': ['postal code', 'zipcode', 'post code', 'zip code', 'postal', 'postcode']
  },

  profilePaths: {
    'firstName': 'personal.firstName',
    'lastName': 'personal.lastName',
    'fullName': 'personal.fullName',
    'email': 'personal.email',
    'phone': 'personal.phone',
    'linkedin': 'personal.linkedin',
    'github': 'personal.github',
    'portfolio': 'personal.portfolio',
    'currentJobTitle': 'professional.currentJobTitle',
    'currentCompany': 'professional.currentCompany',
    'totalExperience': 'professional.totalExperience',
    'expectedSalary': 'professional.expectedSalary',
    'currentSalary': 'professional.currentSalary',
    'noticePeriod': 'professional.noticePeriod',
    'addressLine1': 'address.line1',
    'addressLine2': 'address.line2',
    'addressLine3': 'address.line3',
    'city': 'address.city',
    'state': 'address.state',
    'country': 'address.country',
    'zip': 'address.zip'
  },

  getProfileValue(profile, path) {
    return path.split('.').reduce((obj, key) => obj?.[key], profile);
  },

  matchField(detectedField) {
    const label = (detectedField.normalizedLabel || '').toLowerCase().trim();
    const name = (detectedField.name || '').toLowerCase().replace(/[_\-]/g, ' ').trim();
    const id = (detectedField.id || '').toLowerCase().replace(/[_\-]/g, ' ').trim();
    
    const searchTexts = [label, name, id].filter(Boolean);

    for (const [canonicalKey, synonyms] of Object.entries(this.synonyms)) {
      const allVariants = [canonicalKey, ...synonyms];
      
      for (const text of searchTexts) {
        // 1. Exact match (Confidence: 95)
        if (allVariants.includes(text)) {
          return { profileKey: canonicalKey, confidence: 95 };
        }
        // 2. Contains/Partial match (Confidence: 85)
        for (const variant of allVariants) {
          if (text.includes(variant) || variant.includes(text)) {
            return { profileKey: canonicalKey, confidence: 85 };
          }
        }
      }
    }
    
    // 3. Low confidence fallback for generic patterns (Confidence: 60)
    if (label.includes('name') && !label.includes('first') && !label.includes('last') && !label.includes('given') && !label.includes('family')) {
       return { profileKey: 'fullName', confidence: 60 };
    }
    if (label.includes('address') && !label.includes('line')) {
       return { profileKey: 'addressLine1', confidence: 60 };
    }

    return null;
  },

  buildMappings(detectedFields, profile) {
    const mappings = [];
    for (const field of detectedFields) {
      if (field.isFileUpload) continue;

      const match = this.matchField(field);
      const profileKey = match ? match.profileKey : 'none';
      const profilePath = this.profilePaths[profileKey];
      const value = profilePath ? this.getProfileValue(profile, profilePath) : '';
      
      // We now map fields even if the profile value is empty, so the UI shows 
      // "✓ Matched" instead of "— No match". This confirms the field was recognized.
      const autoAction = (match && match.confidence >= 70) ? 'fill' : 'skip';

      mappings.push({
        selector: field.selector,
        label: field.label || field.name || 'Unnamed',
        profileKey: profileKey,
        profileLabel: profileKey === 'none' ? 'None' : this.formatProfileKey(profileKey),
        value: value ? String(value) : '',
        type: field.type,
        confidence: match ? match.confidence : 0,
        action: autoAction
      });
    }
    return mappings;
  },

  formatProfileKey(key) {
    return key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
  }
};