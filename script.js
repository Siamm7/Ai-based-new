/* Job Recommendation System - unified API client */
(() => {
  "use strict";
  const API_BASE = window.API_BASE_URL || "http://localhost:5000/api";
  const $ = (id) => document.getElementById(id);
  const token = () => localStorage.getItem("authToken");
  const currentUser = () => {
    try { return JSON.parse(localStorage.getItem("studentData") || "null"); }
    catch { return null; }
  };
  const setUser = (user) => localStorage.setItem("studentData", JSON.stringify(user));
  // Keep resume text separate for each account on this browser.
  const resumeStorageKey = (user = currentUser()) => user?.id ? `resumeText:${user.id}` : null;
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
  const skillsOf = (value) => {
    if (Array.isArray(value)) return value;
    if (!value) return [];
    try { const parsed = JSON.parse(value); if (Array.isArray(parsed)) return parsed; } catch {}
    return String(value).split(",").map(s => s.trim()).filter(Boolean);
  };
  async function api(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (!(options.body instanceof FormData) && options.body !== undefined) headers["Content-Type"] = "application/json";
    if (token()) headers.Authorization = `Bearer ${token()}`;
    const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
    return data;
  }
  function requireLogin() {
    if (!token() || !currentUser()) {
      alert("Please log in first.");
      location.href = "login.html";
      return false;
    }
    return true;
  }
  function statusMessage(element, message, isError = false) {
    if (!element) return;
    element.textContent = message;
    element.style.color = isError ? "#b91c1c" : "#15803d";
  }

  // Shared navigation state
  const nav = document.querySelector(".main-nav");
  if (nav && currentUser()) {
    const logout = document.createElement("a");
    logout.href = "#";
    logout.textContent = "Logout";
    logout.addEventListener("click", e => {
      e.preventDefault();
      localStorage.removeItem("authToken");
      localStorage.removeItem("studentData");
      localStorage.removeItem("recruiterToken");
      localStorage.removeItem("recruiterData");
      location.href = "index.html";
    });
    nav.appendChild(logout);
  }

  // Registration
  const registerForm = $("registerForm");
  if (registerForm) registerForm.addEventListener("submit", async e => {
    e.preventDefault();
    const button = registerForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const payload = {
        full_name: $("fullName").value.trim(),
        email: $("email").value.trim(),
        password: $("password").value,
        university: $("university").value.trim(),
        department: $("department").value,
        skills: $("skills").value.split(",").map(s => s.trim()).filter(Boolean).join(", ")
      };
      await api("/students", { method: "POST", body: JSON.stringify(payload) });
      // A newly registered account must not inherit the previous browser session.
      localStorage.removeItem("authToken");
      localStorage.removeItem("studentData");
      alert("Account created. Please log in with your new account.");
      location.href = "login.html";
    } catch (err) { alert(err.message); }
    finally { button.disabled = false; }
  });

  // Login
  const loginForm = $("loginForm");
  if (loginForm) loginForm.addEventListener("submit", async e => {
    e.preventDefault();
    const button = loginForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const data = await api("/login", { method: "POST", body: JSON.stringify({
        email: $("loginEmail").value.trim(), password: $("loginPassword").value
      })});
      localStorage.removeItem("recruiterToken");
      localStorage.removeItem("recruiterData");
      localStorage.setItem("authToken", data.token);
      setUser(data.student);
      location.href = data.student.role === "admin" ? "admin.html" : "profile.html";
    } catch (err) { statusMessage($("loginMessage"), err.message, true); }
    finally { button.disabled = false; }
  });

  // Profile display and update
  async function loadProfile() {
    if (!$("profileName")) return;
    if (!requireLogin()) return;
    try {
      const user = currentUser();
      const data = await api(`/students/${user.id}`);
      const s = data.student;
      setUser(s);
      $("profileName").textContent = s.full_name;
      $("profileEmail").textContent = s.email;
      $("profileUniversity").textContent = s.university || "Not provided";
      $("profileDepartment").textContent = s.department || "Not provided";
      $("profileSkills").textContent = skillsOf(s.skills).join(", ") || "Not provided";
      const overviewFields = {
        profilePhone: "phone",
        profileLocation: "location",
        profileGraduationYear: "graduation_year",
        profileExperienceLevel: "experience_level",
        profilePreferredRoles: "preferred_roles",
        profileTools: "tools",
        profileProjects: "projects",
        profileCertifications: "certifications",
        profileCareerObjective: "career_objective",
        profileLinkedin: "linkedin_url",
        profileGithub: "github_url",
        profilePortfolio: "portfolio_url"
      };
      Object.entries(overviewFields).forEach(([elementId, field]) => {
        const element = $(elementId);
        if (element) element.textContent = s[field] || "Not provided";
      });
      if ($("updateName")) $("updateName").value = s.full_name || "";
      if ($("updateUniversity")) $("updateUniversity").value = s.university || "";
      if ($("updateDepartment")) $("updateDepartment").value = s.department || "";
      if ($("updateSkills")) $("updateSkills").value = skillsOf(s.skills).join(", ");
      const profileFields = {
        updatePhone: "phone", updateLocation: "location", updateGraduationYear: "graduation_year",
        updateCareerObjective: "career_objective", updateExperienceLevel: "experience_level",
        updateTools: "tools", updateProjects: "projects", updateCertifications: "certifications",
        updatePreferredRoles: "preferred_roles", updateLinkedin: "linkedin_url",
        updateGithub: "github_url", updatePortfolio: "portfolio_url"
      };
      Object.entries(profileFields).forEach(([elementId, field]) => {
        if ($(elementId)) $(elementId).value = s[field] ?? "";
      });
      const resumeKey = resumeStorageKey(user);
      if (s.resume_text && resumeKey) localStorage.setItem(resumeKey, s.resume_text);
      if ($("resumeTextEditor") && s.resume_text && !$("resumeTextEditor").value) {
        $("resumeTextEditor").value = s.resume_text;
      }
    } catch (err) { statusMessage($("updateMessage"), err.message, true); }
  }
  loadProfile();

  const updateForm = $("updateForm");
  if (updateForm) updateForm.addEventListener("submit", async e => {
    e.preventDefault();
    if (!requireLogin()) return;
    const user = currentUser();
    try {
      await api(`/students/${user.id}`, { method: "PUT", body: JSON.stringify({
        full_name: $("updateName").value.trim(),
        university: $("updateUniversity").value.trim(),
        department: $("updateDepartment").value.trim(),
        skills: $("updateSkills").value.split(",").map(s => s.trim()).filter(Boolean).join(", "),
        phone: $("updatePhone")?.value.trim() || "",
        location: $("updateLocation")?.value.trim() || "",
        graduation_year: $("updateGraduationYear")?.value || null,
        career_objective: $("updateCareerObjective")?.value.trim() || "",
        experience_level: $("updateExperienceLevel")?.value || "",
        tools: $("updateTools")?.value.trim() || "",
        projects: $("updateProjects")?.value.trim() || "",
        certifications: $("updateCertifications")?.value.trim() || "",
        preferred_roles: $("updatePreferredRoles")?.value.trim() || "",
        linkedin_url: $("updateLinkedin")?.value.trim() || "",
        github_url: $("updateGithub")?.value.trim() || "",
        portfolio_url: $("updatePortfolio")?.value.trim() || ""
      })});
      statusMessage($("updateMessage"), "Profile saved to the database.");
      await loadProfile();
    } catch (err) { statusMessage($("updateMessage"), err.message, true); }
  });

  // Resume upload: extract locally, let the student edit the text, then persist file + text together.
  const resumeInput = $("resume");
  async function extractResumeText(file) {
    let extracted = "";
    if (file.name.toLowerCase().endsWith(".pdf") && window.pdfjsLib) {
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        extracted += content.items.map(item => item.str).join(" ") + "\n";
      }
    } else if (file.name.toLowerCase().endsWith(".docx") && window.mammoth) {
      const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      extracted = result.value;
    }
    return extracted.trim().slice(0, 30000);
  }
  // Best-effort CV parsing: detected values remain editable before saving.
  function parseResumeIntoProfile(text) {
    const source = String(text || "");
    const patterns = {
      updateName: [/^(?:full\s+name|name)\s*[:|-]\s*(.+)$/im],
      updatePhone: [/(?:phone|mobile|contact)\s*[:|-]?\s*(\+?[\d][\d ()-]{7,18})/i],
      updateLocation: [/(?:location|address)\s*[:|-]\s*(.+)$/im],
      updateLinkedin: [/(https?:\/\/(?:www\.)?linkedin\.com\/[^\s]+)/i],
      updateGithub: [/(https?:\/\/(?:www\.)?github\.com\/[^\s]+)/i],
      updateUniversity: [/^.*\b(?:university|college|institute)\b.*$/im],
      updateDepartment: [/(?:department|major|field of study)\s*[:|-]\s*(.+)$/im],
      updateGraduationYear: [/(?:graduation year|expected graduation|class of)\s*[:|-]?\s*((?:19|20|21)\d{2})/i],
      updateSkills: [/(?:technical skills|skills)\s*[:|-]\s*([^\n]+)/i],
      updateProjects: [/(?:projects|personal projects)\s*[:|-]\s*([\s\S]*?)(?=\n[A-Z][A-Z &]{2,}\n|$)/i],
      updateCertifications: [/(?:certifications?|certificates)\s*[:|-]\s*([\s\S]*?)(?=\n[A-Z][A-Z &]{2,}\n|$)/i],
      updateCareerObjective: [/(?:career objective|professional summary|summary)\s*[:|-]\s*([\s\S]*?)(?=\n[A-Z][A-Z &]{2,}\n|$)/i]
    };
    let count = 0;
    for (const [id, list] of Object.entries(patterns)) {
      const field = $(id);
      if (!field) continue;
      for (const pattern of list) {
        const match = source.match(pattern);
        if (match && match[1]) {
          field.value = match[1].trim().slice(0, 5000);
          count++;
          break;
        } else if (match && match[0] && id === "updateUniversity") {
          field.value = match[0].trim().slice(0, 500);
          count++;
          break;
        }
      }
    }
    return count;
  }

  if (resumeInput) resumeInput.addEventListener("change", async () => {
    const file = resumeInput.files[0];
    if ($("fileName")) $("fileName").textContent = file?.name || "No file selected";
    if (!file) return;
    statusMessage($("uploadMessage"), "Extracting resume text...");
    try {
      const extracted = await extractResumeText(file);
      if ($("resumeTextEditor")) $("resumeTextEditor").value = extracted;
      const detected = extracted.length >= 20 ? parseResumeIntoProfile(extracted) : 0;
      statusMessage($("uploadMessage"), extracted.length >= 20
        ? `Text extracted. ${detected} profile fields detected. Review and correct them before saving.`
        : "Could not extract enough text. This may be a scanned PDF; please use a text-based PDF or DOCX.", extracted.length < 20);
    } catch (error) {
      statusMessage($("uploadMessage"), "Could not read this resume: " + error.message, true);
    }
  });

  const uploadBtn = $("uploadBtn");
  if (uploadBtn) uploadBtn.addEventListener("click", async () => {
    if (!requireLogin()) return;
    const file = resumeInput?.files?.[0];
    if (!file) return statusMessage($("uploadMessage"), "Choose a new PDF or DOCX resume first.", true);
    const editedText = ($("resumeTextEditor")?.value || "").trim().slice(0, 30000);
    if (editedText.length < 20) return statusMessage($("uploadMessage"), "The extracted resume text must contain at least 20 characters.", true);
    const user = currentUser();
    const form = new FormData();
    form.append("resume_text", editedText);
    form.append("resume", file);
    uploadBtn.disabled = true;
    try {
      await api(`/students/${user.id}/resume`, { method: "POST", body: form });
      await api(`/students/${user.id}`, { method: "PUT", body: JSON.stringify({
        full_name: $("updateName").value.trim(),
        university: $("updateUniversity").value.trim(),
        department: $("updateDepartment").value.trim(),
        skills: $("updateSkills").value.trim(),
        phone: $("updatePhone").value.trim(),
        location: $("updateLocation").value.trim(),
        graduation_year: $("updateGraduationYear").value || null,
        career_objective: $("updateCareerObjective").value.trim(),
        experience_level: $("updateExperienceLevel").value,
        tools: $("updateTools").value.trim(),
        projects: $("updateProjects").value.trim(),
        certifications: $("updateCertifications").value.trim(),
        preferred_roles: $("updatePreferredRoles").value.trim(),
        linkedin_url: $("updateLinkedin").value.trim(),
        github_url: $("updateGithub").value.trim(),
        portfolio_url: $("updatePortfolio").value.trim()
      })});
      const key = resumeStorageKey(user);
      if (key) localStorage.setItem(key, editedText);
      await loadProfile();
      statusMessage($("uploadMessage"), "Resume text and profile fields saved to the database. They will remain after refresh.");
    } catch (err) {
      statusMessage($("uploadMessage"), err.message, true);
    } finally {
      uploadBtn.disabled = false;
    }
  });

  // Jobs from MySQL API, not localStorage/demo arrays
  let jobs = [];
  const jobsContainer = $("jobsContainer");
  function normalizeJob(row) {
    return {
      ...row,
      type: row.job_type || row.type || "Not specified",
      skills: skillsOf(row.required_skills ?? row.skills),
      description: row.description || ""
    };
  }
  let aiRecommendations = new Map();
  let aiRecommendationError = "";
  function matchScore(job, user) {
    const ai = aiRecommendations.get(Number(job.id));
    const mine = new Set(skillsOf(user?.skills).map(s => s.trim().toLowerCase()).filter(Boolean));
    const required = job.skills.map(s => s.trim()).filter(Boolean);
    const matched = required.filter(skill => mine.has(skill.toLowerCase()));
    const missing = required.filter(skill => !mine.has(skill.toLowerCase()));
    const profileScore = required.length ? Math.round(matched.length / required.length * 100) : 0;
    const rawAiScore = ai?.match_score ?? ai?.final_score ?? ai?.ai_score ?? ai?.score;
    const parsedAiScore = Number(rawAiScore);
    const hasAiScore = Boolean(ai) && rawAiScore !== null && rawAiScore !== undefined && Number.isFinite(parsedAiScore);
    const aiScore = hasAiScore ? Math.max(0, Math.min(100, Math.round(parsedAiScore))) : null;
    // The geometric mean prioritizes jobs that perform well in BOTH scoring systems.
    const combinedScore = hasAiScore ? Math.round(Math.sqrt(aiScore * profileScore)) : profileScore;
    return {
      matched: Array.isArray(ai?.matched_skills) && ai.matched_skills.length ? ai.matched_skills : matched,
      missing: Array.isArray(ai?.missing_skills) && ai.missing_skills.length ? ai.missing_skills : missing,
      aiScore, profileScore, combinedScore,
      semantic: Number(ai?.semantic_score ?? ai?.semanticScore) || 0,
      keyword: Number(ai?.keyword_score ?? ai?.keywordScore) || 0,
      cosine: Number(ai?.cosine_similarity ?? ai?.cosineSimilarity) || 0,
      isAI: hasAiScore
    };
  }
  function setAiStatus(message, isError = false) {
    const status = $("aiRecommendationStatus");
    if (!status) return;
    status.textContent = message;
    status.style.color = isError ? "#b91c1c" : "#475569";
  }
  async function loadAiRecommendations() {
    if (!token() || !currentUser()) {
      setAiStatus("Log in to get CV-based AI recommendations.");
      return;
    }
    const user = currentUser();
    const key = resumeStorageKey(user);
    let resumeText = (key ? localStorage.getItem(key) : "") || "";
    let profileText = "";
    try {
      const profileResponse = await api(`/students/${user.id}`);
      const profile = profileResponse.student || {};
      if (profile.resume_text) {
        resumeText = profile.resume_text;
        if (key) localStorage.setItem(key, resumeText);
      }
      profileText = [
        profile.full_name, profile.university, profile.department, profile.skills,
        profile.career_objective, profile.experience_level, profile.tools,
        profile.projects, profile.certifications, profile.preferred_roles,
        profile.location
      ].filter(Boolean).join("\n");
    } catch (error) {
      console.warn("Could not load saved student profile for AI matching:", error.message);
    }
    const cvText = [resumeText.trim(), profileText].filter(Boolean).join("\n").slice(0, 30000);
    if (cvText.length < 20) {
      setAiStatus("Upload your CV and complete your profile in My Profile to enable AI skill matching.");
      return;
    }
    if (!jobs.length) {
      setAiStatus("No jobs are available to match against your CV.");
      return;
    }
    setAiStatus("Analyzing your CV against available jobs...");
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        if (attempt > 1) {
          setAiStatus(`AI service is still waking up. Retrying automatically (${attempt}/${maxAttempts})...`);
          await new Promise(resolve => setTimeout(resolve, 15000));
        }

        const result = await api("/recommendations", {
          method: "POST",
          body: JSON.stringify({ cv_text: cvText.slice(0, 30000) })
        });
        aiRecommendations = new Map((result.recommendations || []).map(item => [
          Number(item.job_id ?? item.jobId ?? item.id),
          item
        ]).filter(([jobId]) => Number.isFinite(jobId)));
        aiRecommendationError = "";
        setAiStatus(aiRecommendations.size
          ? `AI skill matching completed for ${aiRecommendations.size} jobs.`
          : "The AI service returned no job recommendations.");
        break;
      } catch (error) {
        const isModelStarting = error.message.includes("The AI service is starting and its model is not ready yet");
        if (isModelStarting && attempt < maxAttempts) {
          console.warn(`AI service is not ready yet; retrying (${attempt}/${maxAttempts}).`);
          continue;
        }

        aiRecommendationError = error.message;
        setAiStatus(`AI matching failed: ${error.message}. Showing profile-skill matches instead.`, true);
        console.warn("AI recommendations unavailable:", error.message);
        break;
      }
    }
    renderJobs();
  }
  function renderJobs() {
    if (!jobsContainer) return;
    const search = ($("searchInput")?.value || "").toLowerCase();
    const type = $("jobType")?.value || "All";
    const user = currentUser();
    const filtered = jobs.map(j => ({ ...j, match: matchScore(j, user) }))
      .filter(j => (type === "All" || j.type.toLowerCase() === type.toLowerCase()) &&
        `${j.title} ${j.company} ${j.location} ${j.skills.join(" ")}`.toLowerCase().includes(search))
      .sort((a, b) => {
        // Rank the 30 AI-analyzed jobs by the balance of AI + profile scores.
        if (a.match.isAI !== b.match.isAI) return a.match.isAI ? -1 : 1;
        if (b.match.combinedScore !== a.match.combinedScore) return b.match.combinedScore - a.match.combinedScore;
        if (b.match.aiScore !== a.match.aiScore) return (b.match.aiScore ?? -1) - (a.match.aiScore ?? -1);
        return Number(a.id) - Number(b.id);
      });
    jobsContainer.innerHTML = "";
    if (!filtered.length) {
      if ($("noJobsMessage")) $("noJobsMessage").textContent = "No jobs found in the database. Try another search or ask an admin to add opportunities.";
      return;
    }
    if ($("noJobsMessage")) $("noJobsMessage").textContent = user ? "" : "Log in and add your skills to see personalised match scores.";
    filtered.forEach(job => {
      const card = document.createElement("article");
      card.className = "job-card";
      card.innerHTML = `<h3>${esc(job.title)}</h3>
        <p><strong>Company:</strong> ${esc(job.company)}</p>
        <p><strong>Type:</strong> ${esc(job.type)}</p>
        <p><strong>Location:</strong> ${esc(job.location || "Not specified")}</p>
        <p><strong>Required skills:</strong> ${esc(job.skills.join(", ") || "Not specified")}</p>
        <div class="job-match-scores">
          <div class="job-match-score job-match-score-ai">
            <span>AI Match Score</span>
            <strong>${job.match.isAI ? job.match.aiScore + "%" : "Not analyzed"}</strong>
          </div>
          <div class="job-match-score job-match-score-profile">
            <span>Profile Skill Match</span>
            <strong>${job.match.profileScore}%</strong>
          </div>
        </div>
        <p class="job-combined-score"><strong>Overall ranking score:</strong> ${job.match.combinedScore}%</p>
        <p><strong>Matched skills:</strong> ${esc(job.match.matched.join(", ") || "None")}</p>
        <p><strong>Missing skills:</strong> ${esc(job.match.missing.join(", ") || "None")}</p>
        <div class="job-actions">
        <button class="applyBtn" data-id="${Number(job.id)}">Apply Now</button>
        <button class="detailsBtn" data-id="${Number(job.id)}">View Details</button></div>`;
      jobsContainer.appendChild(card);
    });
  }
  async function loadJobs() {
    if (!jobsContainer) return;
    jobsContainer.innerHTML = "<p>Loading opportunities…</p>";
    try {
      const data = await api("/jobs");
      jobs = (data.jobs || []).map(normalizeJob);
      renderJobs();
      await loadAiRecommendations();
    } catch (err) {
      jobsContainer.innerHTML = `<p class="empty-message">Could not load jobs: ${esc(err.message)}. Start the backend and check your database connection.</p>`;
    }
  }
  if ($("searchInput")) $("searchInput").addEventListener("input", renderJobs);
  if ($("jobType")) $("jobType").addEventListener("change", renderJobs);
  loadJobs();

  // Render job descriptions with safe, limited HTML formatting.
  // Job descriptions may come from external job boards, so never inject raw HTML.
  function renderJobDescription(container, rawDescription) {
    const raw = String(rawDescription ?? "").trim();
    if (!raw) {
      container.textContent = "No job description was provided.";
      return;
    }

    const allowedTags = new Set(["P", "BR", "STRONG", "B", "EM", "I", "U", "UL", "OL", "LI", "H2", "H3", "H4", "BLOCKQUOTE", "A"]);
    const blockedTags = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "SVG", "MATH", "FORM", "INPUT", "BUTTON"]);
    const parsed = new DOMParser().parseFromString(raw, "text/html");
    // Some imported listings contain HTML entities around the whole markup.
    if (!parsed.body.children.length && /&lt;\/?[a-z][^&]*&gt;/i.test(raw)) {
      const decoded = new DOMParser().parseFromString(parsed.body.textContent, "text/html");
      if (decoded.body.children.length) parsed.body.replaceChildren(...decoded.body.childNodes);
    }

    const hasMarkup = parsed.body.querySelector("p,br,strong,b,em,i,u,ul,ol,li,h2,h3,h4,blockquote,a") || /<\/?[a-z][^>]*>/i.test(raw);
    if (!hasMarkup) {
      container.textContent = parsed.body.textContent || raw;
      container.classList.add("job-description-plain");
      return;
    }

    function copySafeNode(node, parent) {
      if (node.nodeType === Node.TEXT_NODE) {
        parent.appendChild(document.createTextNode(node.nodeValue || ""));
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (blockedTags.has(node.tagName)) return;
      if (!allowedTags.has(node.tagName)) {
        Array.from(node.childNodes).forEach(child => copySafeNode(child, parent));
        return;
      }
      const clean = document.createElement(node.tagName.toLowerCase());
      if (node.tagName === "A") {
        const href = node.getAttribute("href") || "";
        try {
          const url = new URL(href, window.location.href);
          if (["http:", "https:", "mailto:"].includes(url.protocol)) {
            clean.setAttribute("href", url.href);
            if (url.protocol !== "mailto:") {
              clean.setAttribute("target", "_blank");
              clean.setAttribute("rel", "noopener noreferrer");
            }
          }
        } catch (_) {}
      }
      Array.from(node.childNodes).forEach(child => copySafeNode(child, clean));
      parent.appendChild(clean);
    }

    Array.from(parsed.body.childNodes).forEach(node => copySafeNode(node, container));
  }

  // Job details and application modal
  function openDetails(job) {
    const old = $("jobDetailsModal");
    if (old) old.remove();

    // Build the dialog with DOM APIs so job descriptions containing markup,
    // quotes or unusual characters cannot break the page's HTML.
    const modal = document.createElement("div");
    modal.id = "jobDetailsModal";
    modal.setAttribute("role", "presentation");

    const dialog = document.createElement("section");
    dialog.className = "job-details-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "jobDetailsTitle");

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "job-details-close";
    closeButton.setAttribute("aria-label", "Close job details");
    closeButton.textContent = "×";

    const eyebrow = document.createElement("span");
    eyebrow.className = "job-details-eyebrow";
    eyebrow.textContent = "JOB OPPORTUNITY";

    const title = document.createElement("h2");
    title.id = "jobDetailsTitle";
    title.textContent = job.title || "Job details";

    const meta = document.createElement("div");
    meta.className = "job-details-meta";
    [job.company, job.type, job.location].filter(Boolean).forEach(value => {
      const item = document.createElement("span");
      item.textContent = value;
      meta.appendChild(item);
    });

    function addSection(heading, value) {
      const section = document.createElement("section");
      section.className = "job-details-section";
      const h = document.createElement("h3");
      h.textContent = heading;
      const p = document.createElement("p");
      p.textContent = value || "Not provided";
      section.append(h, p);
      dialog.appendChild(section);
    }

    const descriptionSection = document.createElement("section");
    descriptionSection.className = "job-details-section";
    const descriptionHeading = document.createElement("h3");
    descriptionHeading.textContent = "Job Description";
    const description = document.createElement("p");
    renderJobDescription(description, job.description);
    descriptionSection.append(descriptionHeading, description);

    const skillsSection = document.createElement("section");
    skillsSection.className = "job-details-section";
    const skillsHeading = document.createElement("h3");
    skillsHeading.textContent = "Required Skills";
    const skills = document.createElement("div");
    skills.className = "job-details-skills";
    (Array.isArray(job.skills) ? job.skills : skillsOf(job.skills)).forEach(skill => {
      const chip = document.createElement("span");
      chip.textContent = skill;
      skills.appendChild(chip);
    });
    if (!skills.children.length) {
      const empty = document.createElement("p");
      empty.textContent = "No specific skills listed.";
      skills.appendChild(empty);
    }
    skillsSection.append(skillsHeading, skills);

    const actions = document.createElement("div");
    actions.className = "job-details-actions";
    if (job.source_url) {
      try {
        const sourceUrl = new URL(job.source_url, window.location.href);
        if (sourceUrl.protocol === "http:" || sourceUrl.protocol === "https:") {
          const link = document.createElement("a");
          link.href = sourceUrl.href;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = "View original posting / Apply →";
          actions.appendChild(link);
        }
      } catch (error) {
        console.warn("Ignoring invalid job source URL:", error.message);
      }
    }

    dialog.append(closeButton, eyebrow, title, meta, descriptionSection, skillsSection, actions);
    modal.appendChild(dialog);
    document.body.appendChild(modal);

    const close = () => {
      modal.remove();
      document.removeEventListener("keydown", onKeyDown);
    };
    const onKeyDown = event => {
      if (event.key === "Escape") close();
    };
    closeButton.addEventListener("click", close);
    modal.addEventListener("click", event => {
      if (event.target === modal) close();
    });
    document.addEventListener("keydown", onKeyDown);
    closeButton.focus();
  }
  function openApply(job) {
    if (!requireLogin()) return;
    const user = currentUser();
    if (user.role === "admin") return alert("Admin accounts cannot apply for jobs.");

    const modal = document.createElement("div");
    modal.id = "applicationModal";
    modal.className = "application-modal";
    modal.innerHTML = `
      <form id="applicationForm" class="application-dialog" role="dialog" aria-modal="true" aria-labelledby="applicationTitle">
        <div class="application-dialog-top">
          <div class="application-heading-icon">↗</div>
          <button type="button" id="closeApply" class="application-close" aria-label="Close application form">×</button>
        </div>
        <p class="application-eyebrow">JOB APPLICATION</p>
        <h2 id="applicationTitle">Apply for this position</h2>
        <p class="application-intro">Review the opportunity details and send your application to the employer.</p>
        <div class="application-job-summary">
          <div class="application-company-mark">${esc((job.company || "J").trim().charAt(0).toUpperCase())}</div>
          <div class="application-job-copy">
            <strong>${esc(job.title)}</strong>
            <span>${esc(job.company || "Company not specified")}</span>
            <small>${esc(job.location || "Location not specified")}</small>
          </div>
        </div>
        <div class="application-form-section">
          <label for="coverLetter">Cover letter <span>Required</span></label>
          <p class="application-field-hint">Tell the employer why you are a good fit for this role.</p>
          <textarea id="coverLetter" rows="7" required maxlength="5000" placeholder="Introduce yourself, describe your relevant skills and explain why you are interested in this opportunity..."></textarea>
          <div class="application-character-hint">Maximum 5,000 characters</div>
        </div>
        <div class="application-submit-area">
          <p class="application-privacy-note">Your application will be recorded in your account.</p>
          <p id="applicationMessage" class="application-message" aria-live="polite"></p>
          <div class="application-actions">
            <button type="button" id="cancelApply" class="application-cancel">Cancel</button>
            <button type="submit" class="application-submit">Submit application <span>→</span></button>
          </div>
        </div>
      </form>`;
    document.body.appendChild(modal);
    document.body.classList.add("application-modal-open");

    const closeApplication = () => {
      modal.remove();
      document.body.classList.remove("application-modal-open");
      document.removeEventListener("keydown", onApplicationKeydown);
    };
    const onApplicationKeydown = event => {
      if (event.key === "Escape") closeApplication();
    };
    $("closeApply").onclick = closeApplication;
    $("cancelApply").onclick = closeApplication;
    modal.addEventListener("click", event => {
      if (event.target === modal) closeApplication();
    });
    document.addEventListener("keydown", onApplicationKeydown);
    $("coverLetter").focus();

    $("applicationForm").addEventListener("submit", async event => {
      event.preventDefault();
      const form = $("applicationForm");
      const submit = form.querySelector('[type="submit"]');
      const coverLetter = $("coverLetter").value.trim();
      if (!coverLetter) {
        $("coverLetter").focus();
        return;
      }
      submit.disabled = true;
      submit.innerHTML = "Submitting application…";
      try {
        const data = await api("/applications", {
          method: "POST",
          body: JSON.stringify({ job_id: job.id, cover_letter: coverLetter })
        });
        if (job.source_url) {
          statusMessage($("applicationMessage"), "Application recorded. Redirecting to the company's application page…");
          window.location.href = job.source_url;
          return;
        }
        statusMessage($("applicationMessage"), data.message || "Your application has been submitted successfully.");
        submit.textContent = "Application submitted";
        setTimeout(closeApplication, 1300);
      } catch (err) {
        statusMessage($("applicationMessage"), err.message, true);
        submit.disabled = false;
        submit.innerHTML = 'Submit application <span>→</span>';
      }
    });
  }
  if (jobsContainer) jobsContainer.addEventListener("click", e => {
    const apply = e.target.closest(".applyBtn"), details = e.target.closest(".detailsBtn");
    if (apply) { const job = jobs.find(j => Number(j.id) === Number(apply.dataset.id)); if (job) openApply(job); }
    if (details) { const job = jobs.find(j => Number(j.id) === Number(details.dataset.id)); if (job) openDetails(job); }
  });

  // My applications page
  async function loadApplications() {
    const container = $("applicationsContainer");
    if (!container) return;
    if (!requireLogin()) return;
    container.textContent = "Loading your applications…";
    try {
      const data = await api("/applications");
      const apps = data.applications || [];
      if (!apps.length) { container.innerHTML = '<div class="empty-message"><h3>No applications yet</h3><p>Your submitted applications will appear here.</p><a class="btn btn-small" href="jobs.html">Browse Jobs</a></div>'; return; }
      container.innerHTML = "";
      apps.forEach(a => {
        const card = document.createElement("article"); card.className = "application-card";
        card.innerHTML = `<h3>${esc(a.title)}</h3><p><b>Company:</b> ${esc(a.company)}</p><p><b>Location:</b> ${esc(a.location)}</p><p><b>Applied:</b> ${esc(a.applied_at)}</p><p><b>Status:</b> ${esc(a.status)}</p>`;
        container.appendChild(card);
      });
    } catch (err) { container.textContent = err.message; }
  }
  loadApplications();

  // Homepage featured opportunities are also loaded from the database.
  const featuredJobs = $("featuredJobs");
  if (featuredJobs) {
    api("/jobs").then(data => {
      const list = (data.jobs || []).slice(0, 3);
      featuredJobs.innerHTML = "";
      if (!list.length) { featuredJobs.innerHTML = '<p>No live listings yet. Log in as an admin to add jobs.</p>'; return; }
      list.forEach(raw => {
        const j = normalizeJob(raw);
        const card = document.createElement("article");
        card.className = "featured-card";
        card.innerHTML = `<div class="company-icon">${esc((j.company || "?").charAt(0).toUpperCase())}</div><h3>${esc(j.title)}</h3><p>${esc(j.company)} · ${esc(j.type)} · ${esc(j.location || "Location not specified")}</p>`;
        featuredJobs.appendChild(card);
      });
    }).catch(err => { featuredJobs.textContent = `Live opportunities unavailable: ${err.message}`; });
  }

  // Start button
  if ($("startBtn")) $("startBtn").addEventListener("click", () => location.href = token() ? "profile.html" : "register.html");
})();
