// services/field-matching.js
const FieldMatcher = {
  synonyms: {
    // Personal
    firstName: [
      "firstname",
      "given name",
      "first",
      "local given name",
      "given name s",
    ],
    lastName: [
      "lastname",
      "family name",
      "surname",
      "last",
      "local family name",
    ],
    fullName: ["fullname", "name", "preferred name"],
    email: ["email address", "e-mail", "mail"],
    phone: [
      "phone number",
      "mobile",
      "mobile number",
      "telephone",
      "tel",
      "contact number",
      "country phone code",
      "phone code",
    ],
    linkedin: ["linkedin url", "linkedin profile"],
    github: ["github url", "github profile"],
    portfolio: ["portfolio website", "website", "personal website"],

    // Professional/Work Experience
    currentJobTitle: ["job title", "title", "position", "current role", "role"],
    currentCompany: [
      "company",
      "employer",
      "current employer",
      "organization",
      "company name",
    ],
    workLocation: ["location", "work location", "job location"],
    roleDescription: [
      "role description",
      "job description",
      "description",
      "responsibilities",
    ],
    currentlyWorkHere: [
      "i currently work here",
      "current employee",
      "currently employed",
    ],

    // Address
    addressLine1: [
      "address line 1",
      "address1",
      "street address",
      "address 1",
      "street 1",
      "address line 1 local",
    ],
    addressLine2: [
      "address line 2",
      "address2",
      "address 2",
      "street 2",
      "apartment",
      "suite",
      "unit",
      "address line 2 local",
    ],
    addressLine3: [
      "address line 3",
      "address3",
      "address 3",
      "street 3",
      "address line 3 local",
    ],
    city: ["town", "city local", "city"],
    state: ["province", "region", "state local", "state", "country region"],
    country: ["nation", "country local", "country"],
    zip: [
      "postal code",
      "zipcode",
      "post code",
      "zip code",
      "postal",
      "postcode",
    ],

    // Education
    degree: ["degree", "qualification", "education level"],
    specialization: ["specialization", "major", "field of study", "subject"],
    university: ["university", "college", "institution", "school"],
    educationLocation: [
      "institution location",
      "school location",
      "university location",
    ],
    startMonth: ["start month", "from month", "begin month"],
    startYear: ["start year", "from year", "begin year", "year"],
    endMonth: ["end month", "to month", "graduation month"],
    endYear: ["end year", "to year", "graduation year", "year"],
    cgpa: ["cgpa", "gpa", "percentage", "grade", "score"],

    // Generic date fields (for Month/Year without context)
    month: ["month"],
    year: ["year"],
    portalPassword: ["password", "new password", "create password"],
    verifyPassword: [
      "verify new password",
      "verify password",
      "confirm password",
      "re-enter password",
    ],
    consentToProcessing: [
      "consent to the processing",
      "i consent",
      "privacy consent",
      "process my personal data",
    ],
  },

  profilePaths: {
    // Personal
    firstName: "personal.firstName",
    lastName: "personal.lastName",
    fullName: "personal.fullName",
    email: "personal.email",
    phone: "personal.phone",
    linkedin: "personal.linkedin",
    github: "personal.github",
    portfolio: "personal.portfolio",

    // Professional
    currentJobTitle: "professional.currentJobTitle",
    currentCompany: "professional.currentCompany",
    workLocation: "professional.preferredWorkLocation",
    roleDescription: "additional.summary",
    currentlyWorkHere: "professional.employmentStatus",

    // Address
    addressLine1: "address.line1",
    addressLine2: "address.line2",
    addressLine3: "address.line3",
    city: "address.city",
    state: "address.state",
    country: "address.country",
    zip: "address.zip",

    // Education (uses first education record)
    degree: "education.0.degree",
    specialization: "education.0.specialization",
    university: "education.0.university",
    educationLocation: "education.0.location",
    startMonth: "education.0.startMonth",
    startYear: "education.0.startYear",
    endMonth: "education.0.endMonth",
    endYear: "education.0.graduationYear",
    cgpa: "education.0.cgpa",

    // Generic date fields
    month: null, // Will be handled specially
    year: null,

    portalPassword: "personal.portalPassword",
    verifyPassword: "personal.portalPassword", // Maps to the same password field
    consentToProcessing: "additional.consentToProcessing",
  },

  getProfileValue(profile, path) {
    if (!path) return "";
    return path.split(".").reduce((obj, key) => {
      if (obj === undefined || obj === null) return undefined;
      if (key === "0" && Array.isArray(obj)) return obj[0];
      return obj[key];
    }, profile);
  },

  matchField(detectedField) {
    const label = (detectedField.normalizedLabel || "").toLowerCase().trim();
    const name = (detectedField.name || "")
      .toLowerCase()
      .replace(/[_\-]/g, " ")
      .trim();
    const id = (detectedField.id || "")
      .toLowerCase()
      .replace(/[_\-]/g, " ")
      .trim();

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

    // 3. Low confidence fallbacks
    if (
      label.includes("name") &&
      !label.includes("first") &&
      !label.includes("last") &&
      !label.includes("given") &&
      !label.includes("family")
    ) {
      return { profileKey: "fullName", confidence: 60 };
    }
    if (label.includes("address") && !label.includes("line")) {
      return { profileKey: "addressLine1", confidence: 60 };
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
      
      let value = profilePath ? this.getProfileValue(profile, profilePath) : '';
      
      // Special handling for the consent checkbox
      if (profileKey === 'consentToProcessing') {
        value = profile.additional?.consentToProcessing === true;
      }
      
      const autoAction = (match && match.confidence >= 70 && (value !== undefined && value !== null && value !== '' && value !== false)) ? 'fill' : 'skip';

      mappings.push({
        selector: field.selector,
        label: field.label || field.name || 'Unnamed',
        profileKey: profileKey,
        profileLabel: profileKey === 'none' ? 'None' : this.formatProfileKey(profileKey),
        value: value !== undefined && value !== null ? String(value) : '',
        type: field.type,
        confidence: match ? match.confidence : 0,
        action: autoAction,
        isCheckbox: field.type === 'checkbox' // Flag for autofill engine
      });
    }
    return mappings;
  },

  formatProfileKey(key) {
    return key
      .replace(/([A-Z])/g, " $1")
      .replace(/^./, (str) => str.toUpperCase());
  },
};
