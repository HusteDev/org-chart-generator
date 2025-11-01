// ==================== GLOBAL VARIABLES ====================
let positionsData = [];
let peopleData = [];
let levelsInput,
  decrementButton,
  incrementButton,
  errorMsg,
  successMsg,
  status,
  canvas,
  ctx;
let downloadBtn, downloadBilletsBtn, downloadPersonnelBtn;
let addPositionBtn, addPersonBtn;
let positionsDropzone, peopleDropzone, positionsStatus, peopleStatus;
let dropzoneContainer, showUploadBtn;
let contextMenu,
  contextMenuRefocus,
  contextMenuReset,
  contextMenuAddChild,
  contextMenuAssignPerson,
  contextMenuAssignReplacement;
let contextMenuTargetPositionId = null;
const peopleMap = new Map();

// Refocus state tracking
let selectedPositionId = null;
let isRefocused = false;
let refocusedPositions = [];
let renderer = null;

// Hover and visual state tracking
let hoveredPositionId = null;
let lastMouseX = null;
let lastMouseY = null;
let refocusRootPositionId = null; // Stores the position that was refocused on

// ==================== MESSAGE DISPLAY FUNCTIONS ====================
function showError(message) {
  if (errorMsg) {
    errorMsg.textContent = message;
    errorMsg.style.display = "block";
    if (successMsg) successMsg.style.display = "none";
  }
  console.error(message);
}

function showSuccess(message) {
  if (successMsg) {
    successMsg.textContent = message;
    successMsg.style.display = "block";
    if (errorMsg) errorMsg.style.display = "none";
  }
  const loadingMsg = document.getElementById("loadingMsg");
  if (loadingMsg) loadingMsg.style.display = "none";
  console.log(message);
}

function showMessage(message) {
  const loadingMsg = document.getElementById("loadingMsg");
  if (loadingMsg) {
    loadingMsg.textContent = message;
    loadingMsg.style.display = "block";
  }
}

// ==================== FILE LOADING FUNCTIONS ====================
async function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (e) =>
      reject(new Error(`Failed to read file: ${file.name}`));
    reader.readAsText(file);
  });
}

async function handleFileDrop(file, type) {
  try {
    // Validate file type
    if (!file.name.endsWith(".json")) {
      showError(`Invalid file type. Please drop a JSON file.`);
      return;
    }

    // Read file
    const fileText = await readFileAsText(file);

    // Parse JSON
    const data = JSON.parse(fileText);

    // Store based on type
    if (type === "positions") {
      positionsData = data;
      localStorage.setItem("orgchart_positions", fileText);
      updateDropzoneState(
        positionsDropzone,
        positionsStatus,
        `Loaded: ${file.name}`,
        true
      );
      console.log(`Loaded ${positionsData.length} positions`);
    } else if (type === "people") {
      peopleData = data;
      localStorage.setItem("orgchart_people", fileText);
      updateDropzoneState(
        peopleDropzone,
        peopleStatus,
        `Loaded: ${file.name}`,
        true
      );
      console.log(`Loaded ${peopleData.length} people`);
    }

    // If both files are loaded, initialize chart and collapse dropzone
    if (positionsData.length > 0 && peopleData.length > 0) {
      showSuccess(
        `Data loaded successfully (${positionsData.length} positions, ${peopleData.length} people)`
      );
      initializeChart();
      collapseDropzone();
      setTimeout(render, 100);
    }
  } catch (error) {
    showError(`Error loading file: ${error.message}`);
    console.error(error);
    // Reset dropzone state on error
    if (type === "positions") {
      updateDropzoneState(positionsDropzone, positionsStatus, "", false);
    } else {
      updateDropzoneState(peopleDropzone, peopleStatus, "", false);
    }
  }
}

function updateDropzoneState(dropzone, statusElement, statusText, isLoaded) {
  if (isLoaded) {
    dropzone.classList.add("loaded");
    statusElement.textContent = statusText;
  } else {
    dropzone.classList.remove("loaded");
    statusElement.textContent = "";
  }
}

// ==================== BUTTON ENABLE/DISABLE FUNCTIONS ====================
function enableDataButtons() {
  if (downloadBtn) downloadBtn.disabled = false;
  if (downloadBilletsBtn) downloadBilletsBtn.disabled = false;
  if (downloadPersonnelBtn) downloadPersonnelBtn.disabled = false;
  if (addPositionBtn) addPositionBtn.disabled = false;
  if (addPersonBtn) addPersonBtn.disabled = false;
}

function disableDataButtons() {
  if (downloadBtn) downloadBtn.disabled = true;
  if (downloadBilletsBtn) downloadBilletsBtn.disabled = true;
  if (downloadPersonnelBtn) downloadPersonnelBtn.disabled = true;
  if (addPositionBtn) addPositionBtn.disabled = true;
  if (addPersonBtn) addPersonBtn.disabled = true;
}

// ==================== DROPZONE COLLAPSE/EXPAND FUNCTIONS ====================
function collapseDropzone() {
  if (dropzoneContainer) {
    dropzoneContainer.classList.add("collapsed");
  }
  if (showUploadBtn) {
    showUploadBtn.classList.add("visible");
  }
  enableDataButtons();
}

function expandDropzone() {
  // Clear localStorage
  localStorage.removeItem("orgchart_positions");
  localStorage.removeItem("orgchart_people");

  // Clear data arrays
  positionsData = [];
  peopleData = [];

  // Clear the canvas/render
  if (canvas && ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.width = 0;
    canvas.height = 0;
  }

  // Clear renderer
  renderer = null;

  // Reset dropzone visual states
  if (positionsDropzone) {
    positionsDropzone.classList.remove("loaded");
    if (positionsStatus) positionsStatus.textContent = "";
  }
  if (peopleDropzone) {
    peopleDropzone.classList.remove("loaded");
    if (peopleStatus) peopleStatus.textContent = "";
  }

  // Show dropzone container
  if (dropzoneContainer) {
    dropzoneContainer.classList.remove("collapsed");
  }

  // Hide the replace button
  if (showUploadBtn) {
    showUploadBtn.classList.remove("visible");
  }

  // Clear any success/error messages
  if (successMsg) successMsg.style.display = "none";
  if (errorMsg) errorMsg.style.display = "none";

  // Disable data-dependent buttons
  disableDataButtons();

  // Show message prompting for new files
  showMessage("Drag and drop new data files to replace existing data");
}

// Load data from localStorage and update dropzone states
function loadData() {
  try {
    const storedPositions = localStorage.getItem("orgchart_positions");
    const storedPeople = localStorage.getItem("orgchart_people");

    if (storedPositions && storedPeople) {
      console.log("Loading data from localStorage");
      positionsData = JSON.parse(storedPositions);
      peopleData = JSON.parse(storedPeople);
      console.log(
        `Loaded ${positionsData.length} positions and ${peopleData.length} people from localStorage`
      );

      // Update dropzone states to show files are loaded
      updateDropzoneState(
        positionsDropzone,
        positionsStatus,
        "Loaded from cache",
        true
      );
      updateDropzoneState(
        peopleDropzone,
        peopleStatus,
        "Loaded from cache",
        true
      );

      initializeChart();
      collapseDropzone();
      setTimeout(render, 100);
    } else {
      console.log("No data in localStorage, waiting for file drop");
      showMessage("Drag and drop your data files below to get started");
    }
  } catch (error) {
    console.error("Error loading from localStorage:", error);
    showError(`Error loading cached data: ${error.message}`);
  }
}

// ==================== DRAG AND DROP FUNCTIONS ====================

function preventDefaults(e) {
  e.preventDefault();
  e.stopPropagation();
}

function setupGlobalDragPrevention() {
  // This catches stray drops over the whole body
  ["dragenter", "dragover", "dragleave", "drop"].forEach((eventName) => {
    document.body.addEventListener(eventName, preventDefaults, false);
  });
}

function setupDropzone(dropzone, type) {
  // 1. Set up dragenter and dragover handler (CRITICAL for cursor change and file opening prevention)
  ["dragenter", "dragover"].forEach((eventName) => {
    dropzone.addEventListener(
      eventName,
      (e) => {
        // Explicitly call preventDefault here on the dropzone element.
        // This is the most reliable way to force the dropEffect and prevent navigation.
        e.preventDefault();

        // This line sets the cursor to the "copy" icon (plus sign)
        e.dataTransfer.dropEffect = "copy";

        dropzone.classList.add("drag-over");
      },
      false
    );
  });

  // 2. Set up dragleave handler (Visual cleanup)
  dropzone.addEventListener(
    "dragleave",
    () => {
      dropzone.classList.remove("drag-over");
    },
    false
  );

  // 3. Handle dropped files
  dropzone.addEventListener(
    "drop",
    (e) => {
      e.preventDefault(); // Repeat prevention just to be safe
      dropzone.classList.remove("drag-over");

      const files = e.dataTransfer.files;
      if (files.length > 0) {
        // This assumes handleFileDrop handles the single file from files[0]
        handleFileDrop(files[0], type);
      }
    },
    false
  );
}

// ==================== QA VALIDATION ====================
function validateAndFixPositionData() {
  let invalidReferences = 0;
  let fixedReferences = 0;

  positionsData.forEach((position) => {
    if (position.person && position.person !== null) {
      // Check if the person ID exists in the people data
      if (!peopleMap.has(position.person)) {
        console.warn(
          `Position "${position.positionName}" (${position.id}) has invalid person reference: ${position.person}`
        );
        invalidReferences++;
        position.person = null;
        fixedReferences++;
      }
    }
  });

  if (invalidReferences > 0) {
    console.log(
      `QA Validation: Found ${invalidReferences} invalid person references. Fixed ${fixedReferences}.`
    );
    showMessage(
      `QA Alert: Fixed ${fixedReferences} invalid person reference(s) in positions`
    );
  } else {
    console.log("QA Validation: All person references are valid");
  }

  return invalidReferences === 0;
}

// ==================== CHART INITIALIZATION ====================
function initializeChart() {
  // Get DOM elements
  downloadBtn = document.getElementById("downloadBtn");
  downloadBilletsBtn = document.getElementById("downloadBilletsBtn");
  downloadPersonnelBtn = document.getElementById("downloadPersonnelBtn");
  addPositionBtn = document.getElementById("addPositionBtn");
  addPersonBtn = document.getElementById("addPersonBtn");
  levelsInput = document.getElementById("levelsInput");
  decrementButton = document.getElementById("decrementButton");
  incrementButton = document.getElementById("incrementButton");
  errorMsg = document.getElementById("errorMsg");
  successMsg = document.getElementById("successMsg");
  status = document.getElementById("status");
  canvas = document.getElementById("chartCanvas");
  ctx = canvas.getContext("2d");

  // Build people map from loaded data
  peopleMap.clear();
  peopleData.forEach((person) => {
    if (person.edipi) {
      peopleMap.set(person.edipi, person);
    }
  });

  // Validate position data against people data
  validateAndFixPositionData();

  console.log("Chart initialized successfully");

  // Set up event listeners now that DOM elements are available
  setupEventListeners();
  // Note: setupModalListeners() is now called in the main DOMContentLoaded to ensure it runs before data load
  populatePersonDropdowns();
}

function setupModalListeners() {
  const addPositionBtn = document.getElementById("addPositionBtn");
  const addPersonBtn = document.getElementById("addPersonBtn");
  const helpBtn = document.getElementById("help-btn");
  const modal = document.getElementById("addPositionModal");
  const personModal = document.getElementById("addPersonModal");
  const helpModal = document.getElementById("helpModal");

  if (helpBtn) {
    helpBtn.addEventListener("click", () => openModal("helpModal"));
  }

  if (addPositionBtn) {
    addPositionBtn.addEventListener("click", () => {
      populatePositionsDropdown();
      openModal("addPositionModal");
    });
  }
  if (addPersonBtn) {
    addPersonBtn.addEventListener("click", () => openModal("addPersonModal"));
  }

  // Close help modal on overlay click
  if (helpModal) {
    helpModal.addEventListener("click", (e) => {
      if (e.target === helpModal) closeModal("helpModal");
    });
  }

  // Close modal on overlay click
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal("addPositionModal");
    });
  }
  if (personModal) {
    personModal.addEventListener("click", (e) => {
      if (e.target === personModal) closeModal("addPersonModal");
    });
  }

  // Close modals on ESC key
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeModal("addPositionModal");
      closeModal("addPersonModal");
    }
  });
}

function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add("active");
    document.body.style.overflow = "hidden";
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove("active");
    document.body.style.overflow = "auto";
  }
}

function populatePersonDropdowns() {
  const personSelect = document.getElementById("posPerson");
  const nextPersonSelect = document.getElementById("posNextPerson");

  if (!personSelect || !peopleData) return;

  // Create person options sorted by rank and name
  const sortedPeople = [...peopleData].sort((a, b) => {
    const nameA = `${a.LName} ${a.FName} ${a.MI}`;
    const nameB = `${b.LName} ${b.FName} ${b.MI}`;
    return nameA.localeCompare(nameB);
  });

  // Rank conversion dictionaries (same as in OrgChartRenderer)
  const rankConversions = {
    Army: {
      E1: "PVT",
      E2: "PVT",
      E3: "PFC",
      E4: "CPL",
      E5: "SGT",
      E6: "SSG",
      E7: "SFC",
      E8: "MSG",
      E9: "SGM",
      O1: "LT",
      O2: "1LT",
      O3: "CPT",
      O4: "MAJ",
      O5: "LTC",
      O6: "COL",
      O7: "BG",
      O8: "MG",
      O9: "LG",
    },
    "Marine Corps": {
      E1: "Pvt",
      E2: "PFC",
      E3: "LCpl",
      E4: "Cpl",
      E5: "Sgt",
      E6: "SSgt",
      E7: "GySgt",
      E8: "MSgt",
      E9: "MGySgt",
      O1: "2Lt",
      O2: "1Lt",
      O3: "Capt",
      O4: "Maj",
      O5: "LtCol",
      O6: "Col",
      O7: "BGen",
      O8: "MajGen",
      O9: "LtGen",
    },
    Navy: {
      E1: "SR",
      E2: "SN",
      E3: "PO3",
      E4: "PO2",
      E5: "PO1",
      E6: "PO1",
      E7: "CPO",
      E8: "MCPO",
      E9: "MCPON",
      O1: "ENS",
      O2: "LTJG",
      O3: "LT",
      O4: "LCDR",
      O5: "CDR",
      O6: "CAPT",
      O7: "RADM",
      O8: "VADM",
      O9: "ADM",
    },
    "Air Force": {
      E1: "AB",
      E2: "AMN",
      E3: "A1C",
      E4: "SrA",
      E5: "SSgt",
      E6: "TSgt",
      E7: "MSgt",
      E8: "CMSgt",
      E9: "CMSAF",
      O1: "2Lt",
      O2: "1Lt",
      O3: "Capt",
      O4: "Maj",
      O5: "LtCol",
      O6: "Col",
      O7: "BGen",
      O8: "MajGen",
      O9: "Gen",
    },
    "Coast Guard": {
      E1: "SR",
      E2: "SN",
      E3: "PO3",
      E4: "PO2",
      E5: "PO1",
      E6: "CPO",
      E7: "SCPO",
      E8: "MCPO",
      E9: "MCPOCG",
      O1: "ENS",
      O2: "LTJG",
      O3: "LT",
      O4: "LCDR",
      O5: "CDR",
      O6: "CAPT",
      O7: "RADM",
      O8: "VADM",
      O9: "ADM",
    },
    "Space Force": {
      E1: "E1",
      E2: "E2",
      E3: "E3",
      E4: "E4",
      E5: "E5",
      E6: "E6",
      E7: "E7",
      E8: "E8",
      E9: "E9",
      O1: "2Lt",
      O2: "1Lt",
      O3: "Capt",
      O4: "Maj",
      O5: "LtCol",
      O6: "Col",
      O7: "BGen",
      O8: "MajGen",
      O9: "Gen",
    },
    "National Guard": {
      E1: "PVT",
      E2: "PVT",
      E3: "PFC",
      E4: "CPL",
      E5: "SGT",
      E6: "SSG",
      E7: "SFC",
      E8: "MSG",
      E9: "SGM",
      O1: "LT",
      O2: "1LT",
      O3: "CPT",
      O4: "MAJ",
      O5: "LTC",
      O6: "COL",
      O7: "BG",
      O8: "MG",
      O9: "LG",
    },
  };

  sortedPeople.forEach((person) => {
    const option = document.createElement("option");

    // Get rank abbreviation based on branch
    let rankAbbrev = person.rank;
    if (
      rankConversions[person.branch] &&
      rankConversions[person.branch][person.rank]
    ) {
      rankAbbrev = rankConversions[person.branch][person.rank];
    }

    const displayName = `${rankAbbrev} ${person.LName}, ${person.FName} ${person.MI}`;
    option.value = person.edipi;
    option.textContent = displayName;
    personSelect.appendChild(option);
  });

  // Populate next person dropdown
  if (nextPersonSelect) {
    sortedPeople.forEach((person) => {
      const option = document.createElement("option");

      // Get rank abbreviation based on branch
      let rankAbbrev = person.rank;
      if (
        rankConversions[person.branch] &&
        rankConversions[person.branch][person.rank]
      ) {
        rankAbbrev = rankConversions[person.branch][person.rank];
      }

      const displayName = `${rankAbbrev} ${person.LName}, ${person.FName} ${person.MI}`;
      option.value = person.edipi;
      option.textContent = displayName;
      nextPersonSelect.appendChild(option);
    });
  }
}

function populatePositionsDropdown() {
  const supervisorSelect = document.getElementById("posSupervisor");

  if (!supervisorSelect || !positionsData) return;

  // Clear existing options except the first one (placeholder)
  supervisorSelect.innerHTML = '<option value="">None (Top Level)</option>';

  // Create position options sorted by position name
  const sortedPositions = [...positionsData].sort((a, b) => {
    return a.positionName.localeCompare(b.positionName);
  });

  sortedPositions.forEach((position) => {
    const option = document.createElement("option");
    const displayName = `${position.id} - ${position.positionName}`;
    option.value = position.id;
    option.textContent = displayName;
    supervisorSelect.appendChild(option);
  });
}

function populateAssignPersonDropdown() {
  const personSelect = document.getElementById("assignPersonSelect");
  if (!personSelect || !peopleData) return;

  // Clear existing options
  personSelect.innerHTML = '<option value="">Select Person</option>';

  // Create person options sorted by name
  const sortedPeople = [...peopleData].sort((a, b) => {
    const nameA = `${a.FName} ${a.MI} ${a.LName}`;
    const nameB = `${b.FName} ${b.MI} ${b.LName}`;
    return nameA.localeCompare(nameB);
  });

  // Rank conversion dictionaries
  const rankConversions = {
    Army: {
      E1: "PVT",
      E2: "PVT",
      E3: "PFC",
      E4: "CPL",
      E5: "SGT",
      E6: "SSG",
      E7: "SFC",
      E8: "MSG",
      E9: "SGM",
      O1: "LT",
      O2: "1LT",
      O3: "CPT",
      O4: "MAJ",
      O5: "LTC",
      O6: "COL",
      O7: "BG",
      O8: "MG",
      O9: "LG",
    },
    "Marine Corps": {
      E1: "Pvt",
      E2: "PFC",
      E3: "LCpl",
      E4: "Cpl",
      E5: "Sgt",
      E6: "SSgt",
      E7: "GySgt",
      E8: "MSgt",
      E9: "MGySgt",
      O1: "2Lt",
      O2: "1Lt",
      O3: "Capt",
      O4: "Maj",
      O5: "LtCol",
      O6: "Col",
      O7: "BGen",
      O8: "MajGen",
      O9: "LtGen",
    },
    Navy: {
      E1: "SR",
      E2: "SN",
      E3: "PO3",
      E4: "PO2",
      E5: "PO1",
      E6: "PO1",
      E7: "CPO",
      E8: "MCPO",
      E9: "MCPON",
      O1: "ENS",
      O2: "LTJG",
      O3: "LT",
      O4: "LCDR",
      O5: "CDR",
      O6: "CAPT",
      O7: "RADM",
      O8: "VADM",
      O9: "ADM",
    },
    "Air Force": {
      E1: "AB",
      E2: "AMN",
      E3: "A1C",
      E4: "SrA",
      E5: "SSgt",
      E6: "TSgt",
      E7: "MSgt",
      E8: "CMSgt",
      E9: "CMSAF",
      O1: "2Lt",
      O2: "1Lt",
      O3: "Capt",
      O4: "Maj",
      O5: "LtCol",
      O6: "Col",
      O7: "BGen",
      O8: "MajGen",
      O9: "Gen",
    },
    "Coast Guard": {
      E1: "SR",
      E2: "SN",
      E3: "PO3",
      E4: "PO2",
      E5: "PO1",
      E6: "CPO",
      E7: "SCPO",
      E8: "MCPO",
      E9: "MCPOCG",
      O1: "ENS",
      O2: "LTJG",
      O3: "LT",
      O4: "LCDR",
      O5: "CDR",
      O6: "CAPT",
      O7: "RADM",
      O8: "VADM",
      O9: "ADM",
    },
    "Space Force": {
      E1: "E1",
      E2: "E2",
      E3: "E3",
      E4: "E4",
      E5: "E5",
      E6: "E6",
      E7: "E7",
      E8: "E8",
      E9: "E9",
      O1: "2Lt",
      O2: "1Lt",
      O3: "Capt",
      O4: "Maj",
      O5: "LtCol",
      O6: "Col",
      O7: "BGen",
      O8: "MajGen",
      O9: "Gen",
    },
    "National Guard": {
      E1: "PVT",
      E2: "PVT",
      E3: "PFC",
      E4: "CPL",
      E5: "SGT",
      E6: "SSG",
      E7: "SFC",
      E8: "MSG",
      E9: "SGM",
      O1: "LT",
      O2: "1LT",
      O3: "CPT",
      O4: "MAJ",
      O5: "LTC",
      O6: "COL",
      O7: "BG",
      O8: "MG",
      O9: "LG",
    },
  };

  sortedPeople.forEach((person) => {
    const option = document.createElement("option");

    // Get rank abbreviation based on branch
    let rankAbbrev = person.rank;
    if (
      rankConversions[person.branch] &&
      rankConversions[person.branch][person.rank]
    ) {
      rankAbbrev = rankConversions[person.branch][person.rank];
    }

    const displayName = `${rankAbbrev} ${person.FName} ${person.MI} ${person.LName}`;
    option.value = person.edipi;
    option.textContent = displayName;
    personSelect.appendChild(option);
  });
}

function populateAssignReplacementDropdown() {
  const replacementSelect = document.getElementById("assignReplacementSelect");
  if (!replacementSelect || !peopleData) return;

  // Clear existing options
  replacementSelect.innerHTML = '<option value="">Select Person</option>';

  // Create person options sorted by name
  const sortedPeople = [...peopleData].sort((a, b) => {
    const nameA = `${a.FName} ${a.MI} ${a.LName}`;
    const nameB = `${b.FName} ${b.MI} ${b.LName}`;
    return nameA.localeCompare(nameB);
  });

  // Rank conversion dictionaries
  const rankConversions = {
    Army: {
      E1: "PVT",
      E2: "PVT",
      E3: "PFC",
      E4: "CPL",
      E5: "SGT",
      E6: "SSG",
      E7: "SFC",
      E8: "MSG",
      E9: "SGM",
      O1: "LT",
      O2: "1LT",
      O3: "CPT",
      O4: "MAJ",
      O5: "LTC",
      O6: "COL",
      O7: "BG",
      O8: "MG",
      O9: "LG",
    },
    "Marine Corps": {
      E1: "Pvt",
      E2: "PFC",
      E3: "LCpl",
      E4: "Cpl",
      E5: "Sgt",
      E6: "SSgt",
      E7: "GySgt",
      E8: "MSgt",
      E9: "MGySgt",
      O1: "2Lt",
      O2: "1Lt",
      O3: "Capt",
      O4: "Maj",
      O5: "LtCol",
      O6: "Col",
      O7: "BGen",
      O8: "MajGen",
      O9: "LtGen",
    },
    Navy: {
      E1: "SR",
      E2: "SN",
      E3: "PO3",
      E4: "PO2",
      E5: "PO1",
      E6: "PO1",
      E7: "CPO",
      E8: "MCPO",
      E9: "MCPON",
      O1: "ENS",
      O2: "LTJG",
      O3: "LT",
      O4: "LCDR",
      O5: "CDR",
      O6: "CAPT",
      O7: "RADM",
      O8: "VADM",
      O9: "ADM",
    },
    "Air Force": {
      E1: "AB",
      E2: "AMN",
      E3: "A1C",
      E4: "SrA",
      E5: "SSgt",
      E6: "TSgt",
      E7: "MSgt",
      E8: "CMSgt",
      E9: "CMSAF",
      O1: "2Lt",
      O2: "1Lt",
      O3: "Capt",
      O4: "Maj",
      O5: "LtCol",
      O6: "Col",
      O7: "BGen",
      O8: "MajGen",
      O9: "Gen",
    },
    "Coast Guard": {
      E1: "SR",
      E2: "SN",
      E3: "PO3",
      E4: "PO2",
      E5: "PO1",
      E6: "CPO",
      E7: "SCPO",
      E8: "MCPO",
      E9: "MCPOCG",
      O1: "ENS",
      O2: "LTJG",
      O3: "LT",
      O4: "LCDR",
      O5: "CDR",
      O6: "CAPT",
      O7: "RADM",
      O8: "VADM",
      O9: "ADM",
    },
    "Space Force": {
      E1: "E1",
      E2: "E2",
      E3: "E3",
      E4: "E4",
      E5: "E5",
      E6: "E6",
      E7: "E7",
      E8: "E8",
      E9: "E9",
      O1: "2Lt",
      O2: "1Lt",
      O3: "Capt",
      O4: "Maj",
      O5: "LtCol",
      O6: "Col",
      O7: "BGen",
      O8: "MajGen",
      O9: "Gen",
    },
    "National Guard": {
      E1: "PVT",
      E2: "PVT",
      E3: "PFC",
      E4: "CPL",
      E5: "SGT",
      E6: "SSG",
      E7: "SFC",
      E8: "MSG",
      E9: "SGM",
      O1: "LT",
      O2: "1LT",
      O3: "CPT",
      O4: "MAJ",
      O5: "LTC",
      O6: "COL",
      O7: "BG",
      O8: "MG",
      O9: "LG",
    },
  };

  sortedPeople.forEach((person) => {
    const option = document.createElement("option");

    // Get rank abbreviation based on branch
    let rankAbbrev = person.rank;
    if (
      rankConversions[person.branch] &&
      rankConversions[person.branch][person.rank]
    ) {
      rankAbbrev = rankConversions[person.branch][person.rank];
    }

    const displayName = `${rankAbbrev} ${person.FName} ${person.MI} ${person.LName}`;
    option.value = person.edipi;
    option.textContent = displayName;
    replacementSelect.appendChild(option);
  });
}

function saveAssignedPerson() {
  const billetId = document.getElementById("assignBilletId").value;
  const personSelect = document.getElementById("assignPersonSelect");
  const selectedPerson = personSelect.value;

  if (!billetId) {
    showError("No billet selected");
    return;
  }

  // Find the position in the data
  const position = positionsData.find((p) => p.id === billetId);
  if (position) {
    position.person = selectedPerson || null;

    // Update localStorage
    localStorage.setItem("orgchart_positions", JSON.stringify(positionsData));

    // Enable the download billets button since data has been modified
    if (downloadBilletsBtn) {
      downloadBilletsBtn.disabled = false;
    }

    // Close modal and re-render
    closeModal("assignPersonModal");
    render();

    if (selectedPerson) {
      const person = peopleMap.get(selectedPerson);
      const personName = person
        ? `${person.rank} ${person.FName} ${person.LName}`
        : "person";
      showMessage(`Assigned ${personName} to ${position.positionName}`);
    } else {
      showMessage(`Cleared person assignment from ${position.positionName}`);
    }
  }
}

function saveAssignedReplacement() {
  const billetId = document.getElementById("replacementBilletId").value;
  const replacementSelect = document.getElementById("assignReplacementSelect");
  const selectedReplacement = replacementSelect.value;

  if (!billetId) {
    showError("No billet selected");
    return;
  }

  // Find the position in the data
  const position = positionsData.find((p) => p.id === billetId);
  if (position) {
    position.nextPerson = selectedReplacement || null;

    // Update localStorage
    localStorage.setItem("orgchart_positions", JSON.stringify(positionsData));

    // Enable the download billets button since data has been modified
    if (downloadBilletsBtn) {
      downloadBilletsBtn.disabled = false;
    }

    // Close modal and re-render
    closeModal("assignReplacementModal");
    render();

    if (selectedReplacement) {
      const person = peopleMap.get(selectedReplacement);
      const personName = person
        ? `${person.rank} ${person.FName} ${person.LName}`
        : "person";
      showMessage(
        `Assigned ${personName} as replacement for ${position.positionName}`
      );
    } else {
      showMessage(
        `Cleared replacement assignment from ${position.positionName}`
      );
    }
  }
}

function savePosition() {
  const newPosition = {
    id: document.getElementById("posId").value,
    positionName: document.getElementById("posName").value,
    rank: document.getElementById("posRank").value,
    careerDesignation: document.getElementById("posCareerId").value,
    branch: document.getElementById("posBranch").value,
    supervisor: document.getElementById("posSupervisor").value || null,
    section: document.getElementById("posSection").value,
    coreAugmentee: document.getElementById("posCoreAugmentee").value,
    person: document.getElementById("posPerson").value || null,
    nextPerson: document.getElementById("posNextPerson").value || null,
    aid: false,
  };

  // Validation
  if (
    !newPosition.id ||
    !newPosition.positionName ||
    !newPosition.rank ||
    !newPosition.branch
  ) {
    showError("Please fill in all required fields (ID, Name, Rank, Branch)");
    return;
  }

  // Add to local data
  positionsData.push(newPosition);

  // Save to localStorage
  localStorage.setItem("positions", JSON.stringify(positionsData));

  // Enable the download billets button since data has changed
  if (downloadBilletsBtn) {
    downloadBilletsBtn.disabled = false;
  }

  // Reset form and close modal
  resetPositionForm();
  closeModal("addPositionModal");
  showSuccess(
    `Position "${newPosition.positionName}" added successfully! Don't forget to download the updated JSON file.`
  );
  render();
}

function resetPositionForm() {
  document.getElementById("posId").value = "";
  document.getElementById("posName").value = "";
  document.getElementById("posRank").value = "";
  document.getElementById("posCareerId").value = "";
  document.getElementById("posBranch").value = "";
  document.getElementById("posSupervisor").value = "";
  document.getElementById("posSection").value = "";
  document.getElementById("posCoreAugmentee").value = "";
  document.getElementById("posPerson").value = "";
  document.getElementById("posNextPerson").value = "";
}

function savePerson() {
  const newPerson = {
    edipi: document.getElementById("personEdipi").value,
    FName: document.getElementById("personFName").value,
    LName: document.getElementById("personLName").value,
    MI: document.getElementById("personMI").value,
    rank: document.getElementById("personRank").value,
    careerDesignator: document.getElementById("personCareer").value,
    branch: document.getElementById("personBranch").value,
    componentType: document.getElementById("personComponent").value,
    reportDate: document.getElementById("personReportDate").value,
    departureDate: document.getElementById("personDepartDate").value,
  };

  // Validation
  if (
    !newPerson.edipi ||
    !newPerson.FName ||
    !newPerson.LName ||
    !newPerson.rank ||
    !newPerson.branch
  ) {
    showError(
      "Please fill in all required fields (EDIPI, First Name, Last Name, Rank, Branch)"
    );
    return;
  }

  // Add to local data
  peopleData.push(newPerson);
  peopleMap.set(newPerson.edipi, newPerson);

  // Save to localStorage
  localStorage.setItem("people", JSON.stringify(peopleData));

  // Enable the download personnel button since data has changed
  if (downloadPersonnelBtn) {
    downloadPersonnelBtn.disabled = false;
  }

  // Reset form and close modal
  resetPersonForm();
  closeModal("addPersonModal");
  showSuccess(
    `Person "${newPerson.FName} ${newPerson.LName}" added successfully! Don't forget to download the updated JSON file.`
  );

  // Re-populate dropdowns
  document.getElementById("posPerson").innerHTML =
    '<option value="">Unassigned</option>';
  document.getElementById("posNextPerson").innerHTML =
    '<option value="">None</option>';
  populatePersonDropdowns();

  render();
}

function resetPersonForm() {
  document.getElementById("personEdipi").value = "";
  document.getElementById("personFName").value = "";
  document.getElementById("personLName").value = "";
  document.getElementById("personMI").value = "";
  document.getElementById("personRank").value = "";
  document.getElementById("personCareer").value = "";
  document.getElementById("personBranch").value = "";
  document.getElementById("personComponent").value = "";
  document.getElementById("personReportDate").value = "";
  document.getElementById("personDepartDate").value = "";
}

function setupEventListeners() {
  // This is called after initializeChart to set up event handlers

  if (levelsInput) {
    // Render on value change in the input box
    levelsInput.addEventListener("change", render);

    // Function to handle the increment/decrement logic
    const updateLevel = (delta) => {
      let currentValue = parseInt(levelsInput.value, 10);
      let newValue = currentValue + delta;

      // Get min/max from HTML attributes (or default if missing)
      const minValue = parseInt(levelsInput.min, 10) || 1;
      const maxValue = parseInt(levelsInput.max, 10) || 6;

      // Clamp the value within the min/max range
      if (newValue < minValue) {
        newValue = minValue;
      } else if (newValue > maxValue) {
        newValue = maxValue;
      }

      levelsInput.value = newValue;
      render(); // Re-render the chart after changing the level
    };

    if (decrementButton) {
      decrementButton.addEventListener("click", () => updateLevel(-1));
    }
    if (incrementButton) {
      incrementButton.addEventListener("click", () => updateLevel(1));
    }
  }

  canvas.addEventListener("click", handleCanvasClick);
  canvas.addEventListener("contextmenu", handleCanvasRightClick);
  canvas.addEventListener("mousemove", handleCanvasMouseMove);
  canvas.addEventListener("mouseleave", handleCanvasMouseLeave);

  downloadBtn.addEventListener("click", () => {
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = "orgchart.png";
    link.click();
  });

  downloadBilletsBtn.addEventListener("click", downloadBillets);
  downloadPersonnelBtn.addEventListener("click", downloadPersonnel);

  console.log("Event listeners set up");
}

function handleCanvasClick(event) {
  if (!renderer || !renderer.nodeMap) return;

  const rect = canvas.getBoundingClientRect();
  const clickX = event.clientX - rect.left;
  const clickY = event.clientY - rect.top;

  // Find which position was clicked
  for (const [posId, node] of renderer.nodeMap.entries()) {
    const boxLeft = node.x - renderer.layout.boxWidth / 2;
    const boxRight = node.x + renderer.layout.boxWidth / 2;
    const boxTop = node.y - renderer.layout.boxHeight / 2;
    const boxBottom = node.y + renderer.layout.boxHeight / 2;

    if (
      clickX >= boxLeft &&
      clickX <= boxRight &&
      clickY >= boxTop &&
      clickY <= boxBottom
    ) {
      selectedPositionId = posId;
      showMessage(
        `Selected: ${
          positionsData.find((p) => p.id === posId)?.positionName || posId
        }`
      );
      // Re-render to show selected state
      canvas.style.cursor = "default";
      render();
      return;
    }
  }
}

function handleCanvasMouseMove(event) {
  if (!renderer || !renderer.nodeMap) return;

  const rect = canvas.getBoundingClientRect();
  const mouseX = event.clientX - rect.left;
  const mouseY = event.clientY - rect.top;

  lastMouseX = mouseX;
  lastMouseY = mouseY;

  // Find which position is being hovered
  let foundHover = false;
  for (const [posId, node] of renderer.nodeMap.entries()) {
    const boxLeft = node.x - renderer.layout.boxWidth / 2;
    const boxRight = node.x + renderer.layout.boxWidth / 2;
    const boxTop = node.y - renderer.layout.boxHeight / 2;
    const boxBottom = node.y + renderer.layout.boxHeight / 2;

    if (
      mouseX >= boxLeft &&
      mouseX <= boxRight &&
      mouseY >= boxTop &&
      mouseY <= boxBottom
    ) {
      if (hoveredPositionId !== posId) {
        hoveredPositionId = posId;
        canvas.style.cursor = "pointer";
        render();
      }
      foundHover = true;
      break;
    }
  }

  if (!foundHover && hoveredPositionId !== null) {
    hoveredPositionId = null;
    canvas.style.cursor = "default";
    render();
  }
}

function handleCanvasMouseLeave(event) {
  hoveredPositionId = null;
  lastMouseX = null;
  lastMouseY = null;
  canvas.style.cursor = "default";
  render();
}

function refocusChart(positionId = null) {
  // Use provided position ID or fall back to selectedPositionId
  const targetPositionId = positionId || selectedPositionId;

  if (!targetPositionId) {
    showError("No position selected");
    return;
  }

  // Save the target position ID for use during render
  refocusRootPositionId = targetPositionId;

  // Get all descendants of target position
  refocusedPositions = getDescendants(refocusRootPositionId);
  if (refocusedPositions.length === 0) {
    refocusedPositions = [refocusRootPositionId];
  }

  isRefocused = true;

  // Clear hover and visual state when refocusing
  hoveredPositionId = null;
  selectedPositionId = null;

  render();
  showMessage(`Refocused on ${refocusedPositions.length} position(s)`);
}

function getDescendants(positionId) {
  const descendants = [positionId];
  const toProcess = [positionId];

  while (toProcess.length > 0) {
    const currentId = toProcess.pop();
    const children = positionsData.filter((p) => p.supervisor === currentId);
    children.forEach((child) => {
      descendants.push(child.id);
      toProcess.push(child.id);
    });
  }

  return descendants;
}

function resetChart() {
  selectedPositionId = null;
  isRefocused = false;
  refocusedPositions = [];
  refocusRootPositionId = null;
  hoveredPositionId = null;
  render();
  showMessage("View reset to normal");
  hideContextMenu();
}

// ==================== CONTEXT MENU FUNCTIONS ====================
function handleCanvasRightClick(event) {
  event.preventDefault(); // Prevent default browser context menu

  if (!renderer || !renderer.nodeMap) return;

  const rect = canvas.getBoundingClientRect();
  const clickX = event.clientX - rect.left;
  const clickY = event.clientY - rect.top;

  // Find which position was right-clicked
  for (const [posId, node] of renderer.nodeMap.entries()) {
    const boxLeft = node.x - renderer.layout.boxWidth / 2;
    const boxRight = node.x + renderer.layout.boxWidth / 2;
    const boxTop = node.y - renderer.layout.boxHeight / 2;
    const boxBottom = node.y + renderer.layout.boxHeight / 2;

    if (
      clickX >= boxLeft &&
      clickX <= boxRight &&
      clickY >= boxTop &&
      clickY <= boxBottom
    ) {
      // Store the position that was right-clicked
      contextMenuTargetPositionId = posId;
      // Show context menu at cursor position
      showContextMenu(event.clientX, event.clientY);
      return;
    }
  }

  // If clicked on empty space, hide context menu
  hideContextMenu();
}

function showContextMenu(x, y) {
  if (!contextMenu) return;

  // Position the context menu at cursor
  contextMenu.style.left = `${x}px`;
  contextMenu.style.top = `${y}px`;
  contextMenu.style.display = "block";

  // Adjust position if menu goes off screen
  setTimeout(() => {
    const menuRect = contextMenu.getBoundingClientRect();
    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight;

    if (menuRect.right > windowWidth) {
      contextMenu.style.left = `${windowWidth - menuRect.width - 5}px`;
    }
    if (menuRect.bottom > windowHeight) {
      contextMenu.style.top = `${windowHeight - menuRect.height - 5}px`;
    }
  }, 0);
}

function hideContextMenu() {
  if (contextMenu) {
    contextMenu.style.display = "none";
    contextMenuTargetPositionId = null;
  }
}

function handleContextMenuRefocus() {
  if (contextMenuTargetPositionId) {
    refocusChart(contextMenuTargetPositionId);
    hideContextMenu();
  }
}

function handleContextMenuAddChild() {
  if (contextMenuTargetPositionId) {
    populatePositionsDropdown();
    // Set the supervisor field to the clicked position
    const supervisorSelect = document.getElementById("posSupervisor");
    if (supervisorSelect) {
      supervisorSelect.value = contextMenuTargetPositionId;
    }
    openModal("addPositionModal");
    hideContextMenu();
  }
}

function handleContextMenuAssignPerson() {
  if (contextMenuTargetPositionId) {
    const position = positionsData.find(
      (p) => p.id === contextMenuTargetPositionId
    );
    if (position) {
      // Populate the modal fields
      document.getElementById("assignBilletId").value = position.id;
      document.getElementById("assignPositionName").value =
        position.positionName;
      document.getElementById("assignRank").value = position.rank;

      // Populate person dropdown
      populateAssignPersonDropdown();

      // Pre-select current person if assigned
      const assignPersonSelect = document.getElementById("assignPersonSelect");
      if (assignPersonSelect && position.person) {
        assignPersonSelect.value = position.person;
      }

      openModal("assignPersonModal");
      hideContextMenu();
    }
  }
}

function handleContextMenuAssignReplacement() {
  if (contextMenuTargetPositionId) {
    const position = positionsData.find(
      (p) => p.id === contextMenuTargetPositionId
    );
    if (position) {
      // Populate the modal fields
      document.getElementById("replacementBilletId").value = position.id;
      document.getElementById("replacementPositionName").value =
        position.positionName;

      // Get current person name
      let currentPersonName = "Vacant";
      if (position.person && peopleMap.has(position.person)) {
        const person = peopleMap.get(position.person);
        currentPersonName = `${person.rank} ${person.FName} ${person.MI} ${person.LName}`;
      }
      document.getElementById("replacementCurrentPerson").value =
        currentPersonName;

      // Populate replacement dropdown
      populateAssignReplacementDropdown();

      // Pre-select current replacement if assigned
      const assignReplacementSelect = document.getElementById(
        "assignReplacementSelect"
      );
      if (assignReplacementSelect && position.nextPerson) {
        assignReplacementSelect.value = position.nextPerson;
      }

      openModal("assignReplacementModal");
      hideContextMenu();
    }
  }
}

function downloadBillets() {
  try {
    const dataStr = JSON.stringify(positionsData, null, 2);
    const dataBlob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `billets-${new Date().toISOString().split("T")[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);

    showMessage("Billets data exported successfully");
  } catch (error) {
    showError(`Error exporting billets: ${error.message}`);
  }
}

function downloadPersonnel() {
  try {
    const dataStr = JSON.stringify(peopleData, null, 2);
    const dataBlob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `personnel-${new Date().toISOString().split("T")[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);

    showMessage("Personnel data exported successfully");
  } catch (error) {
    showError(`Error exporting personnel: ${error.message}`);
  }
}

// ==================== CHART RENDERING ====================

class OrgChartRenderer {
  constructor(positions, people, peopleMap, maxLevels) {
    // Load styles from CSS variables
    this.styles = this.loadStylesFromCSS();

    // Calculate relative text offsets based on font sizes
    const relativeOffsets = this.calculateRelativeOffsets();
    // Override CSS offsets with calculated relative offsets
    this.styles.titleOffset = relativeOffsets.titleOffset;
    this.styles.rankOffset = relativeOffsets.rankOffset;
    this.styles.personOffset = relativeOffsets.personOffset;
    this.styles.departureOffset = relativeOffsets.departureOffset;

    this.positions = new Map();
    this.people = peopleMap;
    this.maxLevels = maxLevels;
    this.nodeMap = new Map(); // Map of position IDs to rendered nodes
    this.layout = {
      boxWidth: this.styles.boxWidth,
      boxHeight: this.styles.boxHeight,
      connectorStroke: this.styles.connectorStroke,
      textPadding: this.styles.textPadding,

      // All spacing multipliers are relative to box dimensions
      multipliers: {
        horizontalGap: 0.167, // 1/6 of boxWidth
        verticalGap: 0.25, // 1/4 of boxHeight
        verticalGapWithAids: 1.75, // 1.75x boxHeight
        aidBranchOffset: 0.75, // 0.75x boxHeight
        twoColumnExtraSpacing: 0.5, // 0.5x boxHeight
        smallConnectorHeight: 0.25, // 0.25x boxHeight
        connectorLengthMin: 0.5, // 0.5x boxHeight
        canvasPadding: 0.5, // 0.5x boxHeight
        aidHorizontalSpacing: 0.611, // 0.611x boxWidth
        aidSubsequentSpacing: 1.111, // 1.111x boxWidth
      },
    };

    // Precalculate derived values for easy access
    this.layout.horizontalGap =
      this.layout.boxWidth * this.layout.multipliers.horizontalGap;
    this.layout.verticalGap =
      this.layout.boxHeight * this.layout.multipliers.verticalGap;
    this.layout.verticalGapWithAids =
      this.layout.boxHeight * this.layout.multipliers.verticalGapWithAids;
    this.layout.aidBranchOffset =
      this.layout.boxHeight * this.layout.multipliers.aidBranchOffset;
    this.layout.twoColumnExtraSpacing =
      this.layout.boxHeight * this.layout.multipliers.twoColumnExtraSpacing;
    this.layout.smallConnectorHeight =
      this.layout.boxHeight * this.layout.multipliers.smallConnectorHeight;
    this.layout.connectorLengthMin =
      this.layout.boxHeight * this.layout.multipliers.connectorLengthMin;
    this.layout.canvasPadding =
      this.layout.boxHeight * this.layout.multipliers.canvasPadding;
    this.layout.aidHorizontalSpacing =
      this.layout.boxWidth * this.layout.multipliers.aidHorizontalSpacing;
    this.layout.aidSubsequentSpacing =
      this.layout.boxWidth * this.layout.multipliers.aidSubsequentSpacing;

    // Military branch color codes (loaded from CSS variables)
    this.branchColors = {
      Army: this.styles.branchArmy,
      "Marine Corps": this.styles.branchMarines,
      Navy: this.styles.branchNavy,
      "Air Force": this.styles.branchAirForce,
      "Coast Guard": this.styles.branchCoastGuard,
      "Space Force": this.styles.branchSpaceForce,
      "National Guard": this.styles.branchNationalGuard,
    };

    // Military rank conversion dictionaries by branch
    this.rankConversions = {
      Army: {
        E1: "PVT",
        E2: "PVT",
        E3: "PFC",
        E4: "CPL",
        E5: "SGT",
        E6: "SSG",
        E7: "SFC",
        E8: "MSG",
        E9: "SGM",
        O1: "LT",
        O2: "1LT",
        O3: "CPT",
        O4: "MAJ",
        O5: "LTC",
        O6: "COL",
        O7: "BG",
        O8: "MG",
        O9: "LG",
      },
      "Marine Corps": {
        E1: "Pvt",
        E2: "PFC",
        E3: "LCpl",
        E4: "Cpl",
        E5: "Sgt",
        E6: "SSgt",
        E7: "GySgt",
        E8: "MSgt",
        E9: "MGySgt",
        O1: "2Lt",
        O2: "1Lt",
        O3: "Capt",
        O4: "Maj",
        O5: "LtCol",
        O6: "Col",
        O7: "BGen",
        O8: "MajGen",
        O9: "LtGen",
      },
      Navy: {
        E1: "SR",
        E2: "SN",
        E3: "PO3",
        E4: "PO2",
        E5: "PO1",
        E6: "PO1",
        E7: "CPO",
        E8: "MCPO",
        E9: "MCPON",
        O1: "ENS",
        O2: "LTJG",
        O3: "LT",
        O4: "LCDR",
        O5: "CDR",
        O6: "CAPT",
        O7: "RADM",
        O8: "VADM",
        O9: "ADM",
      },
      "Air Force": {
        E1: "AB",
        E2: "AMN",
        E3: "A1C",
        E4: "SrA",
        E5: "SSgt",
        E6: "TSgt",
        E7: "MSgt",
        E8: "CMSgt",
        E9: "CMSAF",
        O1: "2Lt",
        O2: "1Lt",
        O3: "Capt",
        O4: "Maj",
        O5: "LtCol",
        O6: "Col",
        O7: "BGen",
        O8: "MajGen",
        O9: "Gen",
      },
      "Coast Guard": {
        E1: "SR",
        E2: "SN",
        E3: "PO3",
        E4: "PO2",
        E5: "PO1",
        E6: "CPO",
        E7: "SCPO",
        E8: "MCPO",
        E9: "MCPOCG",
        O1: "ENS",
        O2: "LTJG",
        O3: "LT",
        O4: "LCDR",
        O5: "CDR",
        O6: "CAPT",
        O7: "RADM",
        O8: "VADM",
        O9: "ADM",
      },
      "Space Force": {
        E1: "E1",
        E2: "E2",
        E3: "E3",
        E4: "E4",
        E5: "E5",
        E6: "E6",
        E7: "E7",
        E8: "E8",
        E9: "E9",
        O1: "2Lt",
        O2: "1Lt",
        O3: "Capt",
        O4: "Maj",
        O5: "LtCol",
        O6: "Col",
        O7: "BGen",
        O8: "MajGen",
        O9: "Gen",
      },
      "National Guard": {
        E1: "PVT",
        E2: "PVT",
        E3: "PFC",
        E4: "CPL",
        E5: "SGT",
        E6: "SSG",
        E7: "SFC",
        E8: "MSG",
        E9: "SGM",
        O1: "LT",
        O2: "1LT",
        O3: "CPT",
        O4: "MAJ",
        O5: "LTC",
        O6: "COL",
        O7: "BG",
        O8: "MG",
        O9: "LG",
      },
    };

    positions.forEach((pos) => {
      if (pos.id) {
        this.positions.set(pos.id, pos);
      }
    });
  }

  // Helper function to build font string from components
  buildFontString(fontFamily, fontSize, bold, italic, smallCaps) {
    let fontString = "";
    if (bold === "1" || bold === true) fontString += "bold ";
    if (italic === "1" || italic === true) fontString += "italic ";
    fontString += `${fontSize}px ${fontFamily}`;
    // Note: small-caps is stored separately; Canvas doesn't support small-caps via font property
    return fontString;
  }

  loadStylesFromCSS() {
    const styles = getComputedStyle(document.documentElement);

    // Helper to get CSS variable value
    const getVar = (name) => styles.getPropertyValue(name).trim();

    // Build font strings from components
    const titleFont = this.buildFontString(
      getVar("--billet-title-font-family"),
      getVar("--billet-title-font-size"),
      getVar("--billet-title-font-bold"),
      getVar("--billet-title-font-italic"),
      getVar("--billet-title-font-small-caps")
    );

    const rankFont = this.buildFontString(
      getVar("--billet-rank-font-family"),
      getVar("--billet-rank-font-size"),
      getVar("--billet-rank-font-bold"),
      getVar("--billet-rank-font-italic"),
      getVar("--billet-rank-font-small-caps")
    );

    const personFont = this.buildFontString(
      getVar("--billet-person-font-family"),
      getVar("--billet-person-font-size"),
      getVar("--billet-person-font-bold"),
      getVar("--billet-person-font-italic"),
      getVar("--billet-person-font-small-caps")
    );

    const designatorFont = this.buildFontString(
      getVar("--billet-designator-font-family"),
      getVar("--billet-designator-font-size"),
      getVar("--billet-designator-font-bold"),
      getVar("--billet-designator-font-italic"),
      getVar("--billet-designator-font-small-caps")
    );

    const departureFont = this.buildFontString(
      getVar("--billet-departure-font-family"),
      getVar("--billet-departure-font-size"),
      getVar("--billet-departure-font-bold"),
      getVar("--billet-departure-font-italic"),
      getVar("--billet-departure-font-small-caps")
    );

    const vacantFont = this.buildFontString(
      getVar("--billet-vacant-font-family"),
      getVar("--billet-vacant-font-size"),
      getVar("--billet-vacant-font-bold"),
      getVar("--billet-vacant-font-italic"),
      getVar("--billet-vacant-font-small-caps")
    );

    // Build mismatch font modifiers
    let mismatchFont = "";
    if (getVar("--billet-mismatch-font-bold") === "1") mismatchFont += "bold ";
    if (getVar("--billet-mismatch-font-italic") === "1") mismatchFont += "italic ";
    mismatchFont = mismatchFont.trim() || "normal";

    return {
      // Box
      boxWidth: parseInt(getVar("--billet-box-width")),
      boxHeight: parseInt(getVar("--billet-box-height")),
      connectorStroke: parseInt(getVar("--billet-connector-stroke")),
      boxBorderStroke: parseInt(getVar("--billet-box-border-stroke")),
      borderStyleCore: getVar("--billet-border-style-core"),
      borderStyleAugmentee: getVar("--billet-border-style-augmentee"),
      textPadding: parseInt(getVar("--billet-text-padding")),
      lineSpacing: parseFloat(getVar("--billet-line-spacing")) || 1.2,

      // Fonts (built from components)
      titleFont: titleFont,
      rankFont: rankFont,
      designatorFont: designatorFont,
      personFont: personFont,
      vacantFont: vacantFont,
      departureFont: departureFont,
      mismatchFont: mismatchFont,

      // Font style flags
      titleFontItalic: getVar("--billet-title-font-italic") === "1",
      titleFontSmallCaps: getVar("--billet-title-font-small-caps") === "1",
      rankFontItalic: getVar("--billet-rank-font-italic") === "1",
      rankFontSmallCaps: getVar("--billet-rank-font-small-caps") === "1",
      personFontItalic: getVar("--billet-person-font-italic") === "1",
      personFontSmallCaps: getVar("--billet-person-font-small-caps") === "1",
      designatorFontItalic: getVar("--billet-designator-font-italic") === "1",
      designatorFontSmallCaps: getVar("--billet-designator-font-small-caps") === "1",
      departureFontItalic: getVar("--billet-departure-font-italic") === "1",
      departureFontSmallCaps: getVar("--billet-departure-font-small-caps") === "1",
      vacantFontItalic: getVar("--billet-vacant-font-italic") === "1",
      vacantFontSmallCaps: getVar("--billet-vacant-font-small-caps") === "1",
      mismatchFontItalic: getVar("--billet-mismatch-font-italic") === "1",
      mismatchFontSmallCaps: getVar("--billet-mismatch-font-small-caps") === "1",

      // Text Colors
      textColor: getVar("--billet-text-color"),
      rankColor: getVar("--billet-rank-color"),
      personColor: getVar("--billet-person-color"),
      designatorColor: getVar("--billet-designator-color"),
      mismatchColor: getVar("--billet-mismatch-color"),
      vacantColor: getVar("--billet-vacant-color"),
      departureNormal: getVar("--billet-departure-normal"),
      departureWarning: getVar("--billet-departure-warning"),
      departureUrgent: getVar("--billet-departure-urgent"),

      // Highlight Properties
      mismatchHighlight: getVar("--billet-mismatch-highlight"),
      highlightPaddingX: parseInt(getVar("--billet-mismatch-highlight-padding-x")) || 4,
      highlightPaddingY: parseInt(getVar("--billet-mismatch-highlight-padding-y")) || 2,
      highlightRadius: parseInt(getVar("--billet-mismatch-highlight-radius")) || 3,

      // Box Colors
      bgNormal: getVar("--billet-bg-normal"),
      bgHover: getVar("--billet-bg-hover"),
      bgCore: getVar("--billet-bg-core"),
      bgAugmentee: getVar("--billet-bg-augmentee"),
      shadowColor: getVar("--billet-shadow-color"),

      // Triangle Colors
      triangleHasSuccessor: getVar("--billet-triangle-has-successor"),
      triangleNoSuccessor: getVar("--billet-triangle-no-successor"),

      // Branch Colors
      branchArmy: getVar("--billet-branch-army"),
      branchMarines: getVar("--billet-branch-marines"),
      branchNavy: getVar("--billet-branch-navy"),
      branchAirForce: getVar("--billet-branch-airforce"),
      branchCoastGuard: getVar("--billet-branch-coastguard"),
      branchSpaceForce: getVar("--billet-branch-spaceforce"),
      branchNationalGuard: getVar("--billet-branch-nationalguard"),

      // Y-offsets (convert to numbers)
      titleOffset: parseInt(getVar("--billet-title-offset")),
      rankOffset: parseInt(getVar("--billet-rank-offset")),
      personOffset: parseInt(getVar("--billet-person-offset")),
      departureOffset: parseInt(getVar("--billet-departure-offset")),

      // X-offsets (convert to numbers)
      rankXOffset: parseInt(getVar("--billet-rank-x-offset")),
      careerXOffset: parseInt(getVar("--billet-career-x-offset")),
    };
  }

  // Parse font size from font string (e.g., "bold 15px Arial" -> 15)
  parseFontSize(fontString) {
    const match = fontString.match(/(\d+(?:\.\d+)?)px/);
    return match ? parseFloat(match[1]) : 12; // default to 12px if not found
  }

  // Calculate relative Y-offsets based on font sizes and line spacing
  calculateRelativeOffsets() {
    const titleSize = this.parseFontSize(this.styles.titleFont);
    const rankSize = this.parseFontSize(this.styles.rankFont);
    const personSize = this.parseFontSize(this.styles.personFont);
    const departureSize = this.parseFontSize(this.styles.departureFont);

    const lineSpacing = this.styles.lineSpacing;

    // Start from top of box, work downward
    // Title starts slightly above center
    const titleOffset =
      -((titleSize * lineSpacing) / 2) - rankSize - personSize / 2;

    // Rank is one line below title
    const rankOffset = titleOffset + titleSize * lineSpacing;

    // Person name is one line below rank
    const personOffset = rankOffset + rankSize * lineSpacing;

    // Departure is one line below person
    const departureOffset = personOffset + personSize * lineSpacing;

    return {
      titleOffset: Math.round(titleOffset),
      rankOffset: Math.round(rankOffset),
      personOffset: Math.round(personOffset),
      departureOffset: Math.round(departureOffset),
    };
  }

  // Draw text highlight background (like a highlighter marker)
  drawTextHighlight(ctx, text, x, y, highlight_color, opts = {}) {
    const {
      paddingX = this.styles.highlightPaddingX || 4,
      paddingY = this.styles.highlightPaddingY || 2,
      radius = this.styles.highlightRadius || 3,
      fill = highlight_color || "rgba(255, 235, 59, 0.6)",
      maxWidth, // optional: pass same maxWidth as fillText if you use it
    } = opts;

    // Measure text
    const metrics = ctx.measureText(text);
    const width = Math.min(metrics.width, maxWidth || metrics.width);

    // Try to use actual ascent/descent; fallback to font-size guess
    const ascent =
      metrics.actualBoundingBoxAscent || parseInt(ctx.font, 10) * 0.8;
    const descent =
      metrics.actualBoundingBoxDescent || parseInt(ctx.font, 10) * 0.2;
    const height = ascent + descent;

    // Canvas y is the text baseline; we want box from above baseline to below it
    const boxX = Math.round(x - width / 2 - paddingX); // centered text
    const boxY = Math.round(y - ascent - paddingY);
    const boxW = Math.round(width + paddingX * 2);
    const boxH = Math.round(height + paddingY * 2);

    ctx.save();
    ctx.fillStyle = fill;

    // Rounded rect
    const r = Math.min(radius, boxH / 2, boxW / 2);
    ctx.beginPath();
    ctx.moveTo(boxX + r, boxY);
    ctx.lineTo(boxX + boxW - r, boxY);
    ctx.quadraticCurveTo(boxX + boxW, boxY, boxX + boxW, boxY + r);
    ctx.lineTo(boxX + boxW, boxY + boxH - r);
    ctx.quadraticCurveTo(
      boxX + boxW,
      boxY + boxH,
      boxX + boxW - r,
      boxY + boxH
    );
    ctx.lineTo(boxX + r, boxY + boxH);
    ctx.quadraticCurveTo(boxX, boxY + boxH, boxX, boxY + boxH - r);
    ctx.lineTo(boxX, boxY + r);
    ctx.quadraticCurveTo(boxX, boxY, boxX + r, boxY);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  truncateText(text, maxLength) {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength - 2) + "...";
  }

  getPositionName(position) {
    const name = position.positionName || position.id || "Unknown";
    return this.truncateText(name, 30);
  }

  getPersonName(edipi) {
    if (!edipi || !this.people) return "";
    const person = this.people.get(edipi);
    if (!person) return "";
    const fn = person.FName || "";
    const ln = person.LName || "";
    return `${fn} ${ln}`.trim();
  }

  getDaysUntilDeparture(departureDate) {
    if (!departureDate) return null;
    const today = new Date();
    const departure = new Date(departureDate);
    const diffMs = departure.getTime() - today.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return diffDays;
  }

  getSubordinates(positionId) {
    const subordinates = this.positions.get(positionId)?.subordinates || [];
    return subordinates
      .map((subId) => this.positions.get(subId))
      .filter((sub) => sub !== undefined);
  }

  getRootPositions() {
    const roots = [];
    this.positions.forEach((pos) => {
      if (!pos.supervisor) {
        roots.push(pos);
      }
    });
    return roots;
  }

  // Build hierarchy of positions up to maxLevels
  buildHierarchy(positionId, currentLevel = 1) {
    const position = this.positions.get(positionId);
    if (!position) return null;

    let subordinates = [];
    let aids = [];
    let hasHiddenChildren = false;

    if (currentLevel < this.maxLevels) {
      // Get direct subordinates
      const allSubs = Array.from(this.positions.values()).filter(
        (p) => p.supervisor === positionId
      );

      for (const sub of allSubs) {
        if (sub.aid) {
          const aidHierarchy = this.buildHierarchy(sub.id, currentLevel);
          if (aidHierarchy) aids.push(aidHierarchy);
        } else {
          const subHierarchy = this.buildHierarchy(sub.id, currentLevel + 1);
          if (subHierarchy) subordinates.push(subHierarchy);
        }
      }
    } else if (currentLevel === this.maxLevels) {
      // Check if there are subordinates but don't recurse
      const allSubs = Array.from(this.positions.values()).filter(
        (p) => p.supervisor === positionId
      );
      hasHiddenChildren = allSubs.filter((s) => !s.aid).length > 0;
    }

    return {
      position,
      subordinates: subordinates.filter((s) => s !== null),
      aids: aids.map((a) => a).filter((a) => a !== null),
      hasHiddenChildren,
      level: currentLevel,
    };
  }

  calculateSubtreeWidth(hierarchy) {
    if (!hierarchy) return 0;

    const regularSubs = hierarchy.subordinates || [];
    if (regularSubs.length === 0) {
      return this.layout.boxWidth;
    }

    const hasAids = hierarchy.aids && hierarchy.aids.length > 0;
    const anySubHasChildren = regularSubs.some(
      (sub) =>
        sub &&
        (sub.subordinates.length > 0 ||
          (sub.aids && sub.aids.length > 0) ||
          sub.hasHiddenChildren)
    );

    if (anySubHasChildren) {
      // Grandchild layout - horizontal with small connectors
      const subWidths = regularSubs.map((sub) =>
        this.calculateSubtreeWidth(sub)
      );
      const totalWidth = subWidths.reduce((a, b) => a + b, 0);
      const gapsWidth = (regularSubs.length - 1) * this.layout.horizontalGap;
      return totalWidth + gapsWidth;
    } else {
      // Leaf layout - determine if 1-3 or 4+
      const numSubs = regularSubs.length;
      if (numSubs <= 3) {
        // Single column - width is just the box width
        return this.layout.boxWidth;
      } else {
        // Two column layout - width is two boxes plus spacing
        return this.layout.boxWidth * 2 + this.layout.twoColumnExtraSpacing;
      }
    }
  }

  calculateNodePositions(hierarchy, x, y) {
    if (!hierarchy) return null;

    const { position, subordinates, aids, hasHiddenChildren } = hierarchy;

    const node = {
      position,
      x,
      y,
      width: this.layout.boxWidth,
      height: this.layout.boxHeight,
      level: hierarchy.level,
      subordinateNodes: [],
      col1Nodes: [],
      col2Nodes: [],
      aidNodes: [],
    };

    const regularSubs = subordinates || [];

    if (regularSubs.length === 0) {
      // Leaf node - no subordinates
      if (aids && aids.length > 0) {
        // Alternating left/right positioning for aids
        let leftAidX =
          x - this.layout.boxWidth / 2 - this.layout.aidHorizontalSpacing;
        let rightAidX =
          x + this.layout.boxWidth / 2 + this.layout.aidHorizontalSpacing;
        const aidY = y + this.layout.boxHeight / 2 + this.layout.verticalGap;

        for (let i = 0; i < aids.length; i++) {
          const aid = aids[i];
          let aidX;

          if (i % 2 === 0) {
            // Even indices: left side
            aidX = leftAidX;
            leftAidX -= this.layout.aidSubsequentSpacing;
          } else {
            // Odd indices: right side
            aidX = rightAidX;
            rightAidX += this.layout.aidSubsequentSpacing;
          }

          const aidNode = this.calculateNodePositions(aid, aidX, aidY);
          if (aidNode) node.aidNodes.push(aidNode);
        }
      }
      return node;
    }

    // Determine layout type
    const anySubHasChildren = regularSubs.some(
      (sub) =>
        sub &&
        (sub.subordinates.length > 0 ||
          (sub.aids && sub.aids.length > 0) ||
          sub.hasHiddenChildren)
    );

    // CASE 1: Leaf layout (no grandchildren)
    if (!anySubHasChildren) {
      const numSubs = regularSubs.length;

      if (numSubs <= 3) {
        // 1-3 items: single column, vertically stacked directly below
        // When supervisor has aids, add extra spacing to position subordinates lower
        const hasAids = aids && aids.length > 0;
        const aidExtension = hasAids
          ? this.layout.boxHeight + this.layout.smallConnectorHeight // 100px extra spacing
          : 0;

        // Position: supervisor.bottom + smallConnectorHeight + aidExtension + boxHeight/2
        let subY =
          y +
          this.layout.boxHeight / 2 +
          this.layout.smallConnectorHeight +
          aidExtension +
          this.layout.boxHeight / 2;

        for (const sub of regularSubs) {
          const subNode = this.calculateNodePositions(sub, x, subY);
          if (subNode) node.subordinateNodes.push(subNode);
          subY += this.layout.boxHeight + this.layout.verticalGap;
        }
      } else {
        // 4+ items: two columns
        const col1Count = Math.ceil(numSubs / 2);
        const col1Subs = regularSubs.slice(0, col1Count);
        const col2Subs = regularSubs.slice(col1Count);

        const col1Width =
          col1Count * this.layout.boxHeight + this.layout.verticalGap;
        const col2Width =
          col2Subs.length * this.layout.boxHeight + this.layout.verticalGap;

        const col1X =
          x - this.layout.boxWidth / 2 - this.layout.twoColumnExtraSpacing / 2;
        const col2X =
          x + this.layout.boxWidth / 2 + this.layout.twoColumnExtraSpacing / 2;

        // When supervisor has aids, add extra spacing to position subordinates lower
        const hasAids = aids && aids.length > 0;
        const aidExtension = hasAids
          ? this.layout.boxHeight + this.layout.smallConnectorHeight // 100px extra spacing
          : 0;

        // Position: supervisor.bottom + smallConnectorHeight + aidExtension + boxHeight/2
        const baseY =
          y +
          this.layout.boxHeight / 2 +
          this.layout.smallConnectorHeight +
          aidExtension +
          this.layout.boxHeight / 2;

        // Column 1
        let col1Y = baseY;
        for (const sub of col1Subs) {
          const subNode = this.calculateNodePositions(sub, col1X, col1Y);
          if (subNode) {
            node.col1Nodes.push(subNode);
            node.subordinateNodes.push(subNode); // Also add to subordinateNodes for connector drawing
          }
          col1Y += this.layout.boxHeight + this.layout.verticalGap;
        }

        // Column 2
        let col2Y = baseY;
        for (const sub of col2Subs) {
          const subNode = this.calculateNodePositions(sub, col2X, col2Y);
          if (subNode) {
            node.col2Nodes.push(subNode);
            node.subordinateNodes.push(subNode); // Also add to subordinateNodes for connector drawing
          }
          col2Y += this.layout.boxHeight + this.layout.verticalGap;
        }
      }
    }
    // CASE 2: Grandchild layout (at least one subordinate has children)
    else {
      const subWidths = regularSubs.map((sub) =>
        this.calculateSubtreeWidth(sub)
      );
      const totalWidth =
        subWidths.reduce((a, b) => a + b, 0) +
        (regularSubs.length - 1) * this.layout.horizontalGap;

      let subX = x - totalWidth / 2;

      // When supervisor has aids, add extra spacing to position subordinates lower
      const hasAids = aids && aids.length > 0;
      const aidExtension = hasAids
        ? this.layout.boxHeight + this.layout.smallConnectorHeight // 100px extra spacing
        : 0;

      // Position: supervisor.bottom + 2x smallConnectorHeight + aidExtension + boxHeight/2
      // (2x gives room for both supervisor's small connector down and subordinates' small connectors up)
      const subY =
        y +
        this.layout.boxHeight / 2 +
        2 * this.layout.smallConnectorHeight +
        aidExtension +
        this.layout.boxHeight / 2;

      for (let i = 0; i < regularSubs.length; i++) {
        const sub = regularSubs[i];
        const subWidth = subWidths[i];

        const subNode = this.calculateNodePositions(
          sub,
          subX + subWidth / 2,
          subY
        );

        if (subNode) node.subordinateNodes.push(subNode);
        subX += subWidth + this.layout.horizontalGap;
      }
    }

    // Handle aids (positioned with alternating left/right)
    if (aids && aids.length > 0) {
      let leftAidX =
        x - this.layout.boxWidth / 2 - this.layout.aidHorizontalSpacing;
      let rightAidX =
        x + this.layout.boxWidth / 2 + this.layout.aidHorizontalSpacing;
      const aidY = y + this.layout.boxHeight / 2 + this.layout.aidBranchOffset;

      for (let i = 0; i < aids.length; i++) {
        const aid = aids[i];
        let aidX;

        if (i % 2 === 0) {
          // Even indices: left side
          aidX = leftAidX;
          leftAidX -= this.layout.aidSubsequentSpacing;
        } else {
          // Odd indices: right side
          aidX = rightAidX;
          rightAidX += this.layout.aidSubsequentSpacing;
        }

        const aidNode = this.calculateNodePositions(aid, aidX, aidY);
        if (aidNode) node.aidNodes.push(aidNode);
      }
    }

    return node;
  }

  collectNodes(node, array) {
    array.push(node);
    if (node.subordinateNodes) {
      node.subordinateNodes.forEach((sub) => this.collectNodes(sub, array));
    }
    if (node.col1Nodes) {
      node.col1Nodes.forEach((sub) => this.collectNodes(sub, array));
    }
    if (node.col2Nodes) {
      node.col2Nodes.forEach((sub) => this.collectNodes(sub, array));
    }
    if (node.aidNodes) {
      node.aidNodes.forEach((aid) => this.collectNodes(aid, array));
    }
  }

  render(ctx) {
    // Clear nodeMap for fresh click detection data
    this.nodeMap.clear();

    // Build hierarchies for all root positions
    const hierarchies = this.getRootPositions().map((root) =>
      this.buildHierarchy(root.id)
    );

    // Calculate initial positions
    const initialX = 0;
    const initialY = 0;

    let allNodes = [];
    const layoutNodes = hierarchies.map((h) => {
      const node = this.calculateNodePositions(h, initialX, initialY);
      this.collectNodes(node, allNodes);
      return node;
    });

    // Calculate bounds
    const canvasPadding = 20;
    const bounds = {
      minX: Infinity,
      maxX: -Infinity,
      minY: Infinity,
      maxY: -Infinity,
    };

    allNodes.forEach((node) => {
      bounds.minX = Math.min(bounds.minX, node.x - node.width / 2);
      bounds.maxX = Math.max(bounds.maxX, node.x + node.width / 2);
      bounds.minY = Math.min(bounds.minY, node.y - node.height / 2);
      bounds.maxY = Math.max(bounds.maxY, node.y + node.height / 2);
    });

    // Set canvas size
    const canvasWidth = Math.ceil(
      bounds.maxX - bounds.minX + 2 * canvasPadding
    );
    const canvasHeight = Math.ceil(
      bounds.maxY - bounds.minY + 2 * canvasPadding
    );

    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    // Calculate offset for drawing
    const offsetX = -bounds.minX + canvasPadding;
    const offsetY = -bounds.minY + canvasPadding;

    // Draw connectors and boxes
    layoutNodes.forEach((node) => {
      this.drawNode(ctx, node, offsetX, offsetY);
    });
  }

  drawNode(ctx, node, offsetX, offsetY) {
    if (!node) return;

    const x = node.x + offsetX;
    const y = node.y + offsetY;

    // Draw subordinate connectors (handles both single/multi-column and grandchild layouts)
    if (node.subordinateNodes && node.subordinateNodes.length > 0) {
      this.drawSubordinateConnectors(ctx, node, offsetX, offsetY, "regular");
      node.subordinateNodes.forEach((sub) =>
        this.drawNode(ctx, sub, offsetX, offsetY)
      );
    }

    // Draw two-column subordinates
    if (node.col1Nodes && node.col1Nodes.length > 0) {
      node.col1Nodes.forEach((sub) =>
        this.drawNode(ctx, sub, offsetX, offsetY)
      );
    }

    if (node.col2Nodes && node.col2Nodes.length > 0) {
      node.col2Nodes.forEach((sub) =>
        this.drawNode(ctx, sub, offsetX, offsetY)
      );
    }

    // Draw aid connectors
    if (node.aidNodes && node.aidNodes.length > 0) {
      this.drawAidConnectors(ctx, node, offsetX, offsetY);
      node.aidNodes.forEach((aid) => this.drawNode(ctx, aid, offsetX, offsetY));
    }

    // Draw box with hover and selected effects
    const isHovered = hoveredPositionId === node.position.id;
    const isSelected = selectedPositionId === node.position.id;

    // Draw drop shadow for hovered positions
    if (isHovered) {
      ctx.shadowColor = this.styles.shadowColor;
      ctx.shadowBlur = 10;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 3;
    }

    // Get person data and position data
    const positionName = this.getPositionName(node.position);
    const personData = this.people.get(node.position.person);

    // Background color: use core/augmentee distinction
    const bgColor = node.position.coreAugmentee === "Core"
      ? this.styles.bgCore
      : this.styles.bgAugmentee;
    ctx.fillStyle = isHovered ? this.styles.bgHover : bgColor;

    // Border color: always use the position's branch color
    const borderColor = this.branchColors[node.position.branch] || "#000000";
    ctx.strokeStyle = borderColor;

    // Increase line width for selected positions, otherwise use box border stroke
    ctx.lineWidth = isSelected ? 4 : this.styles.boxBorderStroke;

    // Set border style based on position type (core vs augmentee)
    const borderStyle = node.position.coreAugmentee === "Core"
      ? this.styles.borderStyleCore
      : this.styles.borderStyleAugmentee;

    if (borderStyle === "dashed") {
      ctx.setLineDash([5, 5]);
    } else if (borderStyle === "dotted") {
      ctx.setLineDash([2, 3]);
    } else {
      ctx.setLineDash([]);
    }

    ctx.fillRect(
      x - this.layout.boxWidth / 2,
      y - this.layout.boxHeight / 2,
      this.layout.boxWidth,
      this.layout.boxHeight
    );
    ctx.strokeRect(
      x - this.layout.boxWidth / 2,
      y - this.layout.boxHeight / 2,
      this.layout.boxWidth,
      this.layout.boxHeight
    );

    // Reset line dash to solid
    ctx.setLineDash([]);

    // Reset shadow
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // Draw text
    ctx.fillStyle = this.styles.textColor;
    ctx.textAlign = "center";

    // Line 1: Position title
    ctx.font = this.styles.titleFont;
    ctx.fillText(
      positionName,
      x,
      y + this.styles.titleOffset,
      this.layout.boxWidth - 4
    );

    // Line 2: Position rank (2-char), careerDesignation
    // Check for rank and career designation mismatches
    const rankMismatch = personData && personData.rank !== node.position.rank;
    const careerMismatch =
      personData &&
      personData.careerDesignator !== node.position.careerDesignation;

    ctx.textAlign = "center";

    // Draw position rank with highlight if mismatch
    ctx.font =
      rankMismatch && this.styles.mismatchFont
        ? `${this.styles.mismatchFont} ${this.styles.rankFont}`
        : this.styles.rankFont;
    if (rankMismatch) {
      this.drawTextHighlight(
        ctx,
        node.position.rank,
        x + this.styles.rankXOffset,
        y + this.styles.rankOffset,
        this.styles.mismatchHighlight
      );
    }
    ctx.fillStyle = rankMismatch
      ? this.styles.mismatchColor
      : this.styles.rankColor;
    ctx.fillText(
      node.position.rank,
      x + this.styles.rankXOffset,
      y + this.styles.rankOffset
    );

    // Draw career designation with highlight if mismatch
    ctx.font =
      careerMismatch && this.styles.mismatchFont
        ? `${this.styles.mismatchFont} ${this.styles.designatorFont}`
        : this.styles.designatorFont;
    if (careerMismatch) {
      this.drawTextHighlight(
        ctx,
        node.position.careerDesignation,
        x + this.styles.careerXOffset,
        y + this.styles.rankOffset,
        this.styles.mismatchHighlight
      );
    }
    ctx.fillStyle = careerMismatch
      ? this.styles.mismatchColor
      : this.styles.designatorColor;
    ctx.fillText(
      node.position.careerDesignation,
      x + this.styles.careerXOffset,
      y + this.styles.rankOffset
    );

    // Line 3: Person rank abbreviation and last name (no comma) or VACANT
    if (!node.position.person || node.position.person === null) {
      // Position is vacant
      ctx.font = this.styles.vacantFont;
      ctx.fillStyle = this.styles.vacantColor;
      ctx.fillText("VACANT", x, y + this.styles.personOffset * 2);
    } else {
      // Get person's rank code and convert to branch-specific abbreviation
      let rankAbbrev = "";
      if (personData) {
        const personRank = personData.rank; // e.g., "O6", "E8"
        const personBranch = personData.branch; // e.g., "Army", "Navy"

        // Look up rank abbreviation in branch-specific dictionary
        if (
          this.rankConversions[personBranch] &&
          this.rankConversions[personBranch][personRank]
        ) {
          rankAbbrev = this.rankConversions[personBranch][personRank];
        } else {
          rankAbbrev = personRank; // Fallback to rank code if not found
        }
      }

      const personRankName = personData
        ? `${rankAbbrev} ${personData.LName}`
        : "";
      ctx.font = this.styles.personFont;
      // Apply branch color to person name
      const branchColor = personData
        ? this.branchColors[personData.branch] || this.styles.textColor
        : this.styles.textColor;
      ctx.fillStyle = branchColor;
      ctx.fillText(personRankName, x, y + this.styles.personOffset);
    }
    // Reset color for next element
    ctx.fillStyle = this.styles.textColor;

    // Line 4: Departure date with conditional highlighting
    if (personData && personData.departureDate) {
      const daysUntilDeparture = this.getDaysUntilDeparture(
        personData.departureDate
      );

      ctx.textAlign = "center";

      // Determine color and font based on days until departure
      let departureColor = this.styles.departureNormal;
      let departureFont = this.styles.departureFont;

      if (daysUntilDeparture !== null) {
        if (daysUntilDeparture <= 30) {
          departureColor = this.styles.departureUrgent;
          departureFont = this.styles.departureUrgentFont
            ? `${this.styles.departureUrgentFont} ${this.styles.departureFont}`
            : this.styles.departureFont;
        } else if (daysUntilDeparture <= 60) {
          departureColor = this.styles.departureWarning;
          departureFont = this.styles.departureWarningFont
            ? `${this.styles.departureWarningFont} ${this.styles.departureFont}`
            : this.styles.departureFont;
        }
      }

      ctx.font = departureFont;
      ctx.fillStyle = departureColor;
      ctx.fillText(
        `Depart: ${personData.departureDate}`,
        x,
        y + this.styles.departureOffset
      );
    }

    // Draw next-person indicator triangle for augmentee positions
    if (node.position && node.position.coreAugmentee === "Augmentee") {
      const boxRight = x + this.layout.boxWidth / 2;
      const boxBottom = y + this.layout.boxHeight / 2;
      const triangleSize = 8;

      // Determine triangle color based on next-person status
      ctx.fillStyle = node.position.nextPerson
        ? this.styles.triangleHasSuccessor
        : this.styles.triangleNoSuccessor;

      // Draw triangle in lower right corner
      ctx.beginPath();
      ctx.moveTo(boxRight - triangleSize, boxBottom); // Left point
      ctx.lineTo(boxRight, boxBottom - triangleSize); // Top point
      ctx.lineTo(boxRight, boxBottom); // Right point
      ctx.closePath();
      ctx.fill();
    }

    // Draw indicator for hidden children (when at max level depth with unseen subordinates)
    if (node.position && node.level === this.maxLevels) {
      const hasHiddenChildren = Array.from(this.positions.values()).some(
        (p) => p.supervisor === node.position.id && !p.aid
      );
      if (hasHiddenChildren) {
        const bottom = y + this.layout.boxHeight / 2;
        ctx.fillStyle = "#ff9800";
        ctx.font = "bold 14px Arial";
        ctx.fillText("↓", x, bottom + 12);
        ctx.textAlign = "center";
      }
    }

    // Add this node to nodeMap for click detection (using canvas coordinates: x and y already have offsetX/offsetY applied)
    if (node.position) {
      this.nodeMap.set(node.position.id, { x, y });
    }
  }

  drawSubordinateConnectors(ctx, node, offsetX, offsetY, type) {
    const x = node.x + offsetX;
    const y = node.y + offsetY;
    const subordinates = node.subordinateNodes;

    if (!subordinates || subordinates.length === 0) return;

    ctx.strokeStyle = "#666";
    ctx.lineWidth = this.layout.connectorStroke;

    // Determine layout type by checking if subordinates have children
    const anySubHasChildren = subordinates.some(
      (sub) =>
        sub &&
        sub.position &&
        (Array.from(this.positions.values()).some(
          (p) => p.supervisor === sub.position.id && !p.aid
        ) ||
          sub.subordinateNodes?.length > 0 ||
          (sub.aids && sub.aids.length > 0))
    );

    if (anySubHasChildren) {
      // GRANDCHILD layout: horizontal row with small vertical connectors
      const topConnectorY = y + this.layout.boxHeight / 2;

      // Check if node has aids to determine if subordinate connector extends further
      const hasAids = node.aidNodes && node.aidNodes.length > 0;

      // When aids are present, extend the connector and shift the horizontal line down
      const connectorExtension = hasAids
        ? this.layout.boxHeight +
          this.layout.smallConnectorHeight +
          this.layout.smallConnectorHeight
        : this.layout.smallConnectorHeight;

      const smallConnectorY = topConnectorY + connectorExtension;
      const horizontalY = topConnectorY;

      // Vertical line from supervisor down to horizontal line
      ctx.beginPath();
      ctx.moveTo(x, topConnectorY);
      ctx.lineTo(x, smallConnectorY);
      ctx.stroke();

      // Draw small vertical connectors and horizontal line
      const leftX = Math.min(...subordinates.map((s) => s.x + offsetX));
      const rightX = Math.max(...subordinates.map((s) => s.x + offsetX));

      // Horizontal line at small connector level
      ctx.beginPath();
      ctx.moveTo(leftX, smallConnectorY);
      ctx.lineTo(rightX, smallConnectorY);
      ctx.stroke();

      // Small vertical connectors from horizontal line down to each subordinate
      subordinates.forEach((sub) => {
        ctx.beginPath();
        ctx.moveTo(sub.x + offsetX, smallConnectorY);
        ctx.lineTo(
          sub.x + offsetX,
          sub.y - this.layout.boxHeight / 2 + offsetY
        );
        ctx.stroke();
      });
    } else if (subordinates.length <= 3) {
      // Single column vertical layout (1-3 items)
      // Pattern: vertical line down + horizontal line + small vertical connectors to each subordinate
      const topConnectorY = y + this.layout.boxHeight / 2;

      // Check if node has aids to determine if subordinate connector extends further
      const hasAids = node.aidNodes && node.aidNodes.length > 0;

      // When aids are present, extend the connector and shift the horizontal line down
      const connectorExtension = hasAids
        ? this.layout.boxHeight +
          this.layout.smallConnectorHeight +
          this.layout.smallConnectorHeight
        : this.layout.smallConnectorHeight;

      // The horizontal line is at the bottom of the extended connector
      const horizontalY = topConnectorY + connectorExtension;

      // The vertical line goes to the same point as the horizontal line
      const connectorEndY = horizontalY;

      // Vertical line from supervisor down (extends further if aids present)
      ctx.beginPath();
      ctx.moveTo(x, topConnectorY);
      ctx.lineTo(x, connectorEndY);
      ctx.stroke();

      // Horizontal line (single point for single column, but conceptually connects small connectors)
      // For single column, there's only one vertical branch, so horizontal line is minimal
      // But we still draw small vertical connectors from horizontal to each subordinate
      subordinates.forEach((sub) => {
        const subX = sub.x + offsetX;
        const subTopY = sub.y - this.layout.boxHeight / 2 + offsetY;

        // Horizontal branch from center line to subordinate
        ctx.beginPath();
        ctx.moveTo(x, horizontalY);
        ctx.lineTo(subX, horizontalY);
        ctx.stroke();

        // Small vertical connector from horizontal to subordinate top (20px)
        ctx.beginPath();
        ctx.moveTo(subX, horizontalY);
        ctx.lineTo(subX, subTopY);
        ctx.stroke();
      });
    } else {
      // Two-column layout (4+ items)
      // Pattern: main vertical down from supervisor, then a vertical line down the center
      // with small connectors from left/right edges of subordinate boxes to the center line

      const col1Nodes = node.col1Nodes || [];
      const col2Nodes = node.col2Nodes || [];
      const allSubs = [...col1Nodes, ...col2Nodes];

      if (allSubs.length > 0) {
        const topConnectorY = y + this.layout.boxHeight / 2;

        // Check if node has aids to determine if subordinate connector extends further
        const hasAids = node.aidNodes && node.aidNodes.length > 0;

        // When aids are present, extend the connector and shift the horizontal line down
        const connectorExtension = hasAids
          ? this.layout.boxHeight +
            this.layout.smallConnectorHeight +
            this.layout.smallConnectorHeight
          : this.layout.smallConnectorHeight;

        const horizontalY = topConnectorY + connectorExtension;

        // Find the lowest subordinate to determine how far the center line extends
        const lowestSubY = Math.max(...allSubs.map((s) => s.y + offsetY));
        // Center line extends to the CENTER (midpoint) of the lowest subordinate, not its bottom

        // Main vertical line from supervisor down to horizontal line
        ctx.beginPath();
        ctx.moveTo(x, topConnectorY);
        ctx.lineTo(x, horizontalY);
        ctx.stroke();

        // Center vertical line from horizontal line down to center of lowest subordinate
        ctx.beginPath();
        ctx.moveTo(x, horizontalY);
        ctx.lineTo(x, lowestSubY);
        ctx.stroke();

        // Small connectors from left/right edges of subordinate boxes to center line
        allSubs.forEach((sub) => {
          const subX = sub.x + offsetX;
          const subTopY = sub.y - this.layout.boxHeight / 2 + offsetY;
          const subCenterY = sub.y + offsetY;

          // Determine if this subordinate is in col1 (left) or col2 (right)
          const isCol1 = col1Nodes.includes(sub);

          if (isCol1) {
            // Left column: connector from right edge of box to center line
            const subRightX = subX + this.layout.boxWidth / 2;
            ctx.beginPath();
            ctx.moveTo(subRightX, subCenterY);
            ctx.lineTo(x, subCenterY);
            ctx.stroke();
          } else {
            // Right column: connector from left edge of box to center line
            const subLeftX = subX - this.layout.boxWidth / 2;
            ctx.beginPath();
            ctx.moveTo(subLeftX, subCenterY);
            ctx.lineTo(x, subCenterY);
            ctx.stroke();
          }
        });
      }
    }
  }

  drawAidConnectors(ctx, node, offsetX, offsetY) {
    const x = node.x + offsetX;
    const y = node.y + offsetY;
    const aids = node.aidNodes || [];

    if (aids.length === 0) return;

    ctx.strokeStyle = "#d32f2f";
    ctx.lineWidth = this.layout.connectorStroke;

    // Subordinate connector extends further when aids are present
    // It extends to boxHeight + smallConnectorHeight + smallConnectorHeight = 120px
    const topConnectorY = y + this.layout.boxHeight / 2;
    const connectorExtension =
      this.layout.boxHeight +
      this.layout.smallConnectorHeight +
      this.layout.smallConnectorHeight;
    const branchExtensionEndY = topConnectorY + connectorExtension;

    // Main vertical line from supervisor down to end of extension
    ctx.beginPath();
    ctx.moveTo(x, topConnectorY);
    ctx.lineTo(x, branchExtensionEndY);
    ctx.stroke();

    // Horizontal line and connections to each aid
    // Aids branch from the MIDPOINT of the extended subordinate connector
    const aidBranchPointY = topConnectorY + connectorExtension / 2;

    aids.forEach((aid, index) => {
      const aidX = aid.x + offsetX;
      const aidCenterY = aid.y + offsetY;

      // Determine which side the aid is on (left or right of supervisor)
      const isLeftSide = aidX < x;

      // Calculate the side edge X of the aid box
      const aidSideX = isLeftSide
        ? aidX - this.layout.boxWidth / 2 // Right edge of left-side aid
        : aidX + this.layout.boxWidth / 2; // Left edge of right-side aid

      // Horizontal line from branch point to side of aid box
      ctx.beginPath();
      ctx.moveTo(x, aidBranchPointY);
      ctx.lineTo(aidSideX, aidBranchPointY);
      ctx.stroke();

      // Vertical line from branch point height to aid box center
      ctx.beginPath();
      ctx.moveTo(aidSideX, aidBranchPointY);
      ctx.lineTo(aidSideX, aidCenterY);
      ctx.stroke();
    });
  }

  drawTextInBox(ctx, text, x, y, maxWidth) {
    const metrics = ctx.measureText(text);
    if (metrics.width <= maxWidth) {
      ctx.fillText(text, x, y);
    } else {
      const truncated = this.truncateText(
        text,
        Math.floor((text.length * maxWidth) / metrics.width)
      );
      ctx.fillText(truncated, x, y);
    }
  }
}

function render() {
  try {
    if (positionsData.length === 0 || peopleData.length === 0) {
      showError("Please load data files first");
      return;
    }

    const maxLevels = parseInt(levelsInput.value, 10);

    // Determine which positions to render
    let positionsToRender = positionsData;
    if (isRefocused && refocusedPositions.length > 0) {
      positionsToRender = positionsData.filter((p) =>
        refocusedPositions.includes(p.id)
      );
      // Set refocus root position as root (no supervisor)
      positionsToRender = positionsToRender.map((p) => {
        if (p.id === refocusRootPositionId) {
          return { ...p, supervisor: null };
        }
        return p;
      });
    }

    renderer = new OrgChartRenderer(
      positionsToRender,
      peopleData,
      peopleMap,
      maxLevels
    );

    // Log hierarchy structure
    const roots = renderer.getRootPositions();
    console.log(`Found ${roots.length} root positions`);

    renderer.render(ctx);
    const modeText = isRefocused
      ? ` (Refocused on ${refocusedPositions.length} position(s))`
      : "";
    showSuccess(`Chart rendered successfully (${maxLevels} levels)${modeText}`);
  } catch (err) {
    showError(`Error rendering chart: ${err.message}`);
    console.error(err);
    console.error(err.stack);
  }
}

// ==================== STYLE CUSTOMIZER FUNCTIONS ====================

// List of available fonts for dropdowns
const AVAILABLE_FONTS = [
  "Arial", "Georgia", "Times New Roman", "Courier New", "Verdana",
  "Trebuchet MS", "Comic Sans MS", "Impact", "Palatino"
];

// CSS variable definitions with user-friendly names and types
const CSS_VARIABLES = {
  "Box Properties": [
    { key: "--billet-box-width", label: "Box Width", type: "range", min: 150, max: 400, unit: "px" },
    { key: "--billet-box-height", label: "Box Height", type: "range", min: 60, max: 200, unit: "px" },
    { key: "--billet-text-padding", label: "Text Padding", type: "range", min: 0, max: 20, unit: "px" },
    { key: "--billet-connector-stroke", label: "Connector Stroke", type: "range", min: 1, max: 5, unit: "px" },
    { key: "--billet-box-border-stroke", label: "Box Border Stroke", type: "range", min: 1, max: 5, unit: "px" },
    { type: "subsection-title", label: "Border Styles (Optional)" },
    { key: "--billet-border-style-core", label: "Core Position Border", type: "select", options: ["solid", "dashed", "dotted"] },
    { key: "--billet-border-style-augmentee", label: "Augmentee Border", type: "select", options: ["solid", "dashed", "dotted"] },
  ],
  "Title Text": [
    { type: "subsection-title", label: "Font" },
    { key: "--billet-title-font-family", label: "Font Family", type: "select", options: AVAILABLE_FONTS },
    { key: "--billet-title-font-size", label: "Font Size", type: "range", min: 10, max: 32, unit: "px" },
    { type: "subsection-title", label: "Styles" },
    { key: "--billet-title-font-bold", label: "Bold", type: "checkbox" },
    { key: "--billet-title-font-italic", label: "Italic", type: "checkbox" },
    { key: "--billet-title-font-small-caps", label: "Small Caps", type: "checkbox" },
    { type: "subsection-title", label: "Color" },
    { key: "--billet-text-color", label: "Text Color", type: "color" },
  ],
  "Rank Text": [
    { type: "subsection-title", label: "Font" },
    { key: "--billet-rank-font-family", label: "Font Family", type: "select", options: AVAILABLE_FONTS },
    { key: "--billet-rank-font-size", label: "Font Size", type: "range", min: 10, max: 32, unit: "px" },
    { type: "subsection-title", label: "Styles" },
    { key: "--billet-rank-font-bold", label: "Bold", type: "checkbox" },
    { key: "--billet-rank-font-italic", label: "Italic", type: "checkbox" },
    { key: "--billet-rank-font-small-caps", label: "Small Caps", type: "checkbox" },
    { type: "subsection-title", label: "Color" },
    { key: "--billet-rank-color", label: "Text Color", type: "color" },
  ],
  "Person Name Text": [
    { type: "subsection-title", label: "Font" },
    { key: "--billet-person-font-family", label: "Font Family", type: "select", options: AVAILABLE_FONTS },
    { key: "--billet-person-font-size", label: "Font Size", type: "range", min: 10, max: 32, unit: "px" },
    { type: "subsection-title", label: "Styles" },
    { key: "--billet-person-font-bold", label: "Bold", type: "checkbox" },
    { key: "--billet-person-font-italic", label: "Italic", type: "checkbox" },
    { key: "--billet-person-font-small-caps", label: "Underline", type: "checkbox" },
    { type: "subsection-title", label: "Color" },
    { key: "--billet-person-color", label: "Text Color", type: "color" },
  ],
  "Designator Text": [
    { type: "subsection-title", label: "Font" },
    { key: "--billet-designator-font-family", label: "Font Family", type: "select", options: AVAILABLE_FONTS },
    { key: "--billet-designator-font-size", label: "Font Size", type: "range", min: 10, max: 32, unit: "px" },
    { type: "subsection-title", label: "Styles" },
    { key: "--billet-designator-font-bold", label: "Bold", type: "checkbox" },
    { key: "--billet-designator-font-italic", label: "Italic", type: "checkbox" },
    { key: "--billet-designator-font-small-caps", label: "Underline", type: "checkbox" },
    { type: "subsection-title", label: "Color" },
    { key: "--billet-designator-color", label: "Text Color", type: "color" },
  ],
  "Departure Text": [
    { type: "subsection-title", label: "Font" },
    { key: "--billet-departure-font-family", label: "Font Family", type: "select", options: AVAILABLE_FONTS },
    { key: "--billet-departure-font-size", label: "Font Size", type: "range", min: 10, max: 32, unit: "px" },
    { type: "subsection-title", label: "Styles" },
    { key: "--billet-departure-font-bold", label: "Bold", type: "checkbox" },
    { key: "--billet-departure-font-italic", label: "Italic", type: "checkbox" },
    { key: "--billet-departure-font-small-caps", label: "Underline", type: "checkbox" },
    { type: "subsection-title", label: "Colors" },
    { key: "--billet-departure-normal", label: "Normal Color", type: "color" },
    { key: "--billet-departure-warning", label: "Warning Color (31-60 days)", type: "color" },
    { key: "--billet-departure-urgent", label: "Urgent Color (≤30 days)", type: "color" },
  ],
  "Vacant Position Text": [
    { type: "subsection-title", label: "Font" },
    { key: "--billet-vacant-font-family", label: "Font Family", type: "select", options: AVAILABLE_FONTS },
    { key: "--billet-vacant-font-size", label: "Font Size", type: "range", min: 10, max: 32, unit: "px" },
    { type: "subsection-title", label: "Styles" },
    { key: "--billet-vacant-font-bold", label: "Bold", type: "checkbox" },
    { key: "--billet-vacant-font-italic", label: "Italic", type: "checkbox" },
    { key: "--billet-vacant-font-underline", label: "Underline", type: "checkbox" },
    { type: "subsection-title", label: "Color" },
    { key: "--billet-vacant-color", label: "Text Color", type: "color" },
  ],
  "Mismatch Styling": [
    { type: "subsection-title", label: "Font Styles" },
    { key: "--billet-mismatch-font-bold", label: "Bold", type: "checkbox" },
    { key: "--billet-mismatch-font-italic", label: "Italic", type: "checkbox" },
    { key: "--billet-mismatch-font-underline", label: "Underline", type: "checkbox" },
    { type: "subsection-title", label: "Colors" },
    { key: "--billet-mismatch-color", label: "Text Color", type: "color" },
    { key: "--billet-mismatch-highlight", label: "Highlight Color", type: "color" },
    { key: "--billet-mismatch-highlight-padding-x", label: "Highlight Padding X", type: "range", min: 0, max: 10, unit: "px" },
    { key: "--billet-mismatch-highlight-padding-y", label: "Highlight Padding Y", type: "range", min: 0, max: 10, unit: "px" },
    { key: "--billet-mismatch-highlight-radius", label: "Highlight Border Radius", type: "range", min: 0, max: 10, unit: "px" },
  ],
  "Branch Colors": [
    { key: "--billet-branch-army", label: "Army Color", type: "color" },
    { key: "--billet-branch-navy", label: "Navy Color", type: "color" },
    { key: "--billet-branch-marines", label: "Marines Color", type: "color" },
    { key: "--billet-branch-airforce", label: "Air Force Color", type: "color" },
    { key: "--billet-branch-coastguard", label: "Coast Guard Color", type: "color" },
    { key: "--billet-branch-spaceforce", label: "Space Force Color", type: "color" },
    { key: "--billet-branch-nationalguard", label: "National Guard Color", type: "color" },
  ],
  "Box Colors & Backgrounds": [
    { key: "--billet-bg-normal", label: "Background Color (Default)", type: "color" },
    { key: "--billet-bg-hover", label: "Hover Background", type: "color" },
    { type: "subsection-title", label: "Core vs Augmentee" },
    { key: "--billet-bg-core", label: "Core Position Background", type: "color" },
    { key: "--billet-bg-augmentee", label: "Augmentee Background", type: "color" },
  ],
  "Status Indicators": [
    { key: "--billet-triangle-has-successor", label: "Has Successor Color", type: "color" },
    { key: "--billet-triangle-no-successor", label: "No Successor Color", type: "color" },
  ],
  "Position Offsets": [
    { key: "--billet-title-offset", label: "Title Y Offset", type: "range", min: -50, max: 10, unit: "px" },
    { key: "--billet-rank-offset", label: "Rank Y Offset", type: "range", min: -20, max: 30, unit: "px" },
    { key: "--billet-person-offset", label: "Person Y Offset", type: "range", min: -10, max: 50, unit: "px" },
    { key: "--billet-departure-offset", label: "Departure Y Offset", type: "range", min: 0, max: 60, unit: "px" },
    { key: "--billet-rank-x-offset", label: "Rank X Offset", type: "range", min: -50, max: 10, unit: "px" },
    { key: "--billet-career-x-offset", label: "Career X Offset", type: "range", min: -10, max: 50, unit: "px" },
  ],
  "Text Spacing": [
    { key: "--billet-line-spacing", label: "Line Spacing", type: "range", min: 0.5, max: 3, step: 0.1, unit: "multiplier" },
  ],
};

// Get current CSS variable value
function getCSSVariable(variableName) {
  return getComputedStyle(document.documentElement).getPropertyValue(variableName).trim();
}

// Set CSS variable value
function setCSSVariable(variableName, value) {
  document.documentElement.style.setProperty(variableName, value);
}

// Generate customizer form HTML
function generateCustomizerForm() {
  let html = "";

  for (const [section, variables] of Object.entries(CSS_VARIABLES)) {
    html += `<div class="customizer-section">`;
    html += `<div class="customizer-section-title">${section}</div>`;

    for (const variable of variables) {
      // Handle subsection titles
      if (variable.type === "subsection-title") {
        html += `<div class="customizer-subsection-title">${variable.label}</div>`;
        continue;
      }

      const currentValue = getCSSVariable(variable.key);
      const id = `customizer-${variable.key}`;

      html += `<div class="customizer-item">`;
      html += `<div class="customizer-label">`;
      html += `<span class="customizer-label-text">${variable.label}</span>`;
      if (variable.unit) {
        html += `<span class="customizer-label-description">${variable.unit}</span>`;
      }
      html += `</div>`;

      if (variable.type === "color") {
        html += `<div class="customizer-control color-input-wrapper">`;
        html += `<input type="color" id="${id}" value="${currentValue.replace(/\s/g, '')}" data-var="${variable.key}">`;
        html += `<span class="color-value" id="${id}-value">${currentValue}</span>`;
        html += `</div>`;
      } else if (variable.type === "range") {
        const numValue = parseFloat(currentValue);
        const step = variable.step || 1;
        html += `<div class="customizer-control">`;
        html += `<input type="range" id="${id}" min="${variable.min}" max="${variable.max}" step="${step}" value="${numValue}" data-var="${variable.key}">`;
        html += `<span class="range-value" id="${id}-value">${numValue}</span>`;
        html += `</div>`;
      } else if (variable.type === "text") {
        html += `<div class="customizer-control">`;
        html += `<input type="text" id="${id}" class="customizer-text-input" value="${currentValue}" data-var="${variable.key}">`;
        html += `</div>`;
      } else if (variable.type === "checkbox") {
        const isChecked = currentValue === "1" || currentValue === "true" ? "checked" : "";
        html += `<div class="customizer-control">`;
        html += `<input type="checkbox" id="${id}" class="customizer-checkbox" ${isChecked} data-var="${variable.key}">`;
        html += `</div>`;
      } else if (variable.type === "select") {
        html += `<div class="customizer-control">`;
        html += `<select id="${id}" class="customizer-select" data-var="${variable.key}">`;
        for (const option of variable.options) {
          const selected = currentValue === option ? "selected" : "";
          html += `<option value="${option}" ${selected}>${option}</option>`;
        }
        html += `</select>`;
        html += `</div>`;
      }

      html += `</div>`;
    }

    html += `</div>`;
  }

  return html;
}

// Initialize style customizer
function initializeStyleCustomizer() {
  const customizeBtn = document.getElementById("customizeThemeBtn");
  const customizeFormContainer = document.getElementById("customizeFormContainer");

  if (!customizeBtn || !customizeFormContainer) return;

  // Generate form on first open
  let formGenerated = false;

  customizeBtn.addEventListener("click", () => {
    if (!formGenerated) {
      customizeFormContainer.innerHTML = generateCustomizerForm();
      attachCustomizerEventListeners();
      formGenerated = true;
      loadCustomizationsFromStorage();
    }
    openModal("styleCustomizerModal");
  });
}

// Attach event listeners to customizer inputs
function attachCustomizerEventListeners() {
  const renderChart = () => {
    if (canvas && ctx && positionsData.length > 0 && peopleData.length > 0) {
      render();
    }
  };

  // Color inputs
  document.querySelectorAll('input[type="color"][data-var]').forEach(input => {
    input.addEventListener("input", (e) => {
      const varName = e.target.dataset.var;
      const value = e.target.value;
      setCSSVariable(varName, value);

      // Update value display
      const valueDisplay = document.getElementById(`${e.target.id}-value`);
      if (valueDisplay) {
        valueDisplay.textContent = value.toUpperCase();
      }

      // Save to localStorage
      saveCustomizationsToStorage();
      renderChart();
    });
  });

  // Range inputs
  document.querySelectorAll('input[type="range"][data-var]').forEach(input => {
    input.addEventListener("input", (e) => {
      const varName = e.target.dataset.var;
      const value = e.target.value;
      setCSSVariable(varName, value);

      // Update value display
      const valueDisplay = document.getElementById(`${e.target.id}-value`);
      if (valueDisplay) {
        valueDisplay.textContent = value;
      }

      // Save to localStorage
      saveCustomizationsToStorage();
      renderChart();
    });
  });

  // Text inputs
  document.querySelectorAll('input[type="text"].customizer-text-input[data-var]').forEach(input => {
    input.addEventListener("change", (e) => {
      const varName = e.target.dataset.var;
      const value = e.target.value;
      setCSSVariable(varName, value);

      // Save to localStorage
      saveCustomizationsToStorage();
      renderChart();
    });
  });

  // Checkbox inputs
  document.querySelectorAll('input[type="checkbox"].customizer-checkbox[data-var]').forEach(input => {
    input.addEventListener("change", (e) => {
      const varName = e.target.dataset.var;
      const value = e.target.checked ? "1" : "0";
      setCSSVariable(varName, value);

      // Save to localStorage
      saveCustomizationsToStorage();
      renderChart();
    });
  });

  // Select inputs
  document.querySelectorAll('select.customizer-select[data-var]').forEach(input => {
    input.addEventListener("change", (e) => {
      const varName = e.target.dataset.var;
      const value = e.target.value;
      setCSSVariable(varName, value);

      // Save to localStorage
      saveCustomizationsToStorage();
      renderChart();
    });
  });
}

// Save customizations to localStorage
function saveCustomizationsToStorage() {
  const customizations = {};

  document.querySelectorAll('[data-var]').forEach(input => {
    const varName = input.dataset.var;
    let value;

    if (input.type === "checkbox") {
      value = input.checked ? "1" : "0";
    } else {
      value = input.value;
    }

    customizations[varName] = value;
  });

  localStorage.setItem("orgchart_theme_customizations", JSON.stringify(customizations));
}

// Load customizations from localStorage
function loadCustomizationsFromStorage() {
  const stored = localStorage.getItem("orgchart_theme_customizations");

  if (!stored) return;

  try {
    const customizations = JSON.parse(stored);

    for (const [varName, value] of Object.entries(customizations)) {
      setCSSVariable(varName, value);

      // Update input values
      const input = document.querySelector(`[data-var="${varName}"]`);
      if (input) {
        if (input.type === "checkbox") {
          input.checked = value === "1" || value === "true";
        } else {
          input.value = value;
        }

        // Update value display for color inputs
        const valueDisplay = document.getElementById(`${input.id}-value`);
        if (valueDisplay && input.type === "color") {
          valueDisplay.textContent = value.toUpperCase();
        }
      }
    }
  } catch (err) {
    console.error("Error loading customizations from storage:", err);
  }
}

// Reset theme to defaults
function resetThemeToDefaults() {
  if (!confirm("Reset all theme customizations to defaults?")) return;

  // Reset CSS variables to their defaults
  const defaults = {
    "--billet-box-width": "220",
    "--billet-box-height": "120",
    "--billet-text-padding": "5",
    "--billet-connector-stroke": "2",
    "--billet-box-border-stroke": "2",
    "--billet-border-style-core": "solid",
    "--billet-border-style-augmentee": "solid",
    "--billet-line-spacing": "1.5",
    "--billet-title-font-family": "Arial",
    "--billet-title-font-size": "18",
    "--billet-title-font-bold": "1",
    "--billet-title-font-italic": "0",
    "--billet-title-font-underline": "0",
    "--billet-text-color": "#000",
    "--billet-rank-font-family": "Arial",
    "--billet-rank-font-size": "15",
    "--billet-rank-font-bold": "0",
    "--billet-rank-font-italic": "0",
    "--billet-rank-font-underline": "0",
    "--billet-rank-color": "#000",
    "--billet-person-font-family": "Arial",
    "--billet-person-font-size": "15",
    "--billet-person-font-bold": "1",
    "--billet-person-font-italic": "0",
    "--billet-person-font-small-caps": "0",
    "--billet-person-color": "#000",
    "--billet-designator-font-family": "Arial",
    "--billet-designator-font-size": "13",
    "--billet-designator-font-bold": "0",
    "--billet-designator-font-italic": "0",
    "--billet-designator-font-small-caps": "0",
    "--billet-designator-color": "#000",
    "--billet-mismatch-font-bold": "1",
    "--billet-mismatch-font-italic": "0",
    "--billet-mismatch-font-underline": "0",
    "--billet-mismatch-color": "#000000",
    "--billet-mismatch-highlight": "rgba(189, 255, 48, 0.806)",
    "--billet-mismatch-highlight-padding-x": "4",
    "--billet-mismatch-highlight-padding-y": "2",
    "--billet-mismatch-highlight-radius": "3",
    "--billet-departure-font-family": "Arial",
    "--billet-departure-font-size": "14",
    "--billet-departure-font-bold": "0",
    "--billet-departure-font-italic": "0",
    "--billet-departure-font-small-caps": "0",
    "--billet-departure-normal": "#000",
    "--billet-departure-warning": "#fab52c",
    "--billet-departure-urgent": "#ff0000",
    "--billet-vacant-font-family": "Arial",
    "--billet-vacant-font-size": "18",
    "--billet-vacant-font-bold": "1",
    "--billet-vacant-font-italic": "0",
    "--billet-vacant-font-underline": "0",
    "--billet-vacant-color": "#ff0000",
    "--billet-branch-army": "#2d5016",
    "--billet-branch-marines": "#8b0000",
    "--billet-branch-navy": "#003366",
    "--billet-branch-airforce": "#239fb1",
    "--billet-branch-coastguard": "#c41e3a",
    "--billet-branch-spaceforce": "#742fa9",
    "--billet-branch-nationalguard": "#556b2f",
    "--billet-bg-normal": "#ffffff",
    "--billet-bg-hover": "#f2f1f1",
    "--billet-bg-core": "#ffffff",
    "--billet-bg-augmentee": "#fffef0",
    "--billet-shadow-color": "rgba(0, 0, 0, 0.5)",
    "--billet-triangle-has-successor": "#03d203",
    "--billet-triangle-no-successor": "#ff9500",
    "--billet-title-offset": "-16",
    "--billet-rank-offset": "-2",
    "--billet-person-offset": "15",
    "--billet-departure-offset": "30",
    "--billet-rank-x-offset": "-35",
    "--billet-career-x-offset": "30",
  };

  // Apply defaults
  for (const [varName, value] of Object.entries(defaults)) {
    setCSSVariable(varName, value);
  }

  // Clear localStorage
  localStorage.removeItem("orgchart_theme_customizations");

  // Regenerate form
  const customizeFormContainer = document.getElementById("customizeFormContainer");
  if (customizeFormContainer) {
    customizeFormContainer.innerHTML = generateCustomizerForm();
    attachCustomizerEventListeners();
  }

  // Re-render if chart is loaded
  if (canvas && ctx && positionsData.length > 0 && peopleData.length > 0) {
    render();
  }

  showSuccess("Theme reset to defaults");
}

window.addEventListener("DOMContentLoaded", () => {
  // Get dropzone elements
  positionsDropzone = document.getElementById("positionsDropzone");
  peopleDropzone = document.getElementById("peopleDropzone");
  positionsStatus = document.getElementById("positionsStatus");
  peopleStatus = document.getElementById("peopleStatus");
  dropzoneContainer = document.getElementById("dropzoneContainer");
  showUploadBtn = document.getElementById("showUploadBtn");
  errorMsg = document.getElementById("errorMsg");
  successMsg = document.getElementById("successMsg");
  levelsSelect = document.getElementById("levelsSelect");

  // Get context menu elements
  contextMenu = document.getElementById("contextMenu");
  contextMenuRefocus = document.getElementById("contextMenuRefocus");
  contextMenuReset = document.getElementById("contextMenuReset");
  contextMenuAddChild = document.getElementById("contextMenuAddChild");
  contextMenuAssignPerson = document.getElementById("contextMenuAssignPerson");
  contextMenuAssignReplacement = document.getElementById(
    "contextMenuAssignReplacement"
  );

  // Set up context menu event listeners
  if (contextMenuRefocus) {
    contextMenuRefocus.addEventListener("click", handleContextMenuRefocus);
  }
  if (contextMenuReset) {
    contextMenuReset.addEventListener("click", resetChart);
  }
  if (contextMenuAddChild) {
    contextMenuAddChild.addEventListener("click", handleContextMenuAddChild);
  }
  if (contextMenuAssignPerson) {
    contextMenuAssignPerson.addEventListener(
      "click",
      handleContextMenuAssignPerson
    );
  }
  if (contextMenuAssignReplacement) {
    contextMenuAssignReplacement.addEventListener(
      "click",
      handleContextMenuAssignReplacement
    );
  }

  // Set up show upload button event listener
  if (showUploadBtn) {
    showUploadBtn.addEventListener("click", expandDropzone);
  }

  // Set up legend toggle functionality
  const legendToggle = document.getElementById("legendToggle");
  const legendContainer = document.querySelector(".legend-container");
  if (legendToggle && legendContainer) {
    legendToggle.addEventListener("click", () => {
      legendContainer.classList.toggle("collapsed");
    });
  }

  // Hide context menu when clicking anywhere else
  document.addEventListener("click", (event) => {
    if (contextMenu && !contextMenu.contains(event.target)) {
      hideContextMenu();
    }
  });

  // Hide context menu on ESC key
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hideContextMenu();
    }
  });

  // Prevent default drag behavior globally to stop browser from opening dropped files
  setupGlobalDragPrevention();

  // Set up drag and drop for both dropzones
  setupDropzone(positionsDropzone, "positions");
  setupDropzone(peopleDropzone, "people");

  // Set up modal listeners (help button, etc.) even before data is loaded
  setupModalListeners();

  // Try to load from localStorage
  loadData();

  // Initialize style customizer
  initializeStyleCustomizer();

  // Load theme customizations from localStorage on page load
  loadCustomizationsFromStorageOnPageLoad();
});

// Load customizations from localStorage on page load (without modal)
function loadCustomizationsFromStorageOnPageLoad() {
  const stored = localStorage.getItem("orgchart_theme_customizations");

  if (!stored) return;

  try {
    const customizations = JSON.parse(stored);

    for (const [varName, value] of Object.entries(customizations)) {
      setCSSVariable(varName, value);
    }
  } catch (err) {
    console.error("Error loading theme customizations on page load:", err);
  }
}
