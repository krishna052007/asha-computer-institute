import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  addDoc,
  query,
  where,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyC2QP8vOg4kuMKTLKHFvIV5mds9CtOyAHI",
  authDomain: "asha-computer-institute.firebaseapp.com",
  projectId: "asha-computer-institute",
  storageBucket: "asha-computer-institute.firebasestorage.app",
  messagingSenderId: "284654652725",
  appId: "1:284654652725:web:9719f6e2da5c6abc84107c",
  measurementId: "G-1RK54YNYNC"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

let activeStudent = null;
let cachedStudents = [];

// Navigation
function showSection(sectionId) {
  document.querySelectorAll(".page-section").forEach(sec => sec.classList.remove("active"));
  document.getElementById(sectionId).classList.add("active");

  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.target === sectionId);
  });
}
window.showSection = showSection;

// Utility: Calculate Result Stats
function calculateStats(subjects = []) {
  const max = subjects.length * 100;
  const obtained = subjects.reduce((sum, s) => sum + Number(s.marks || 0), 0);
  const percent = max > 0 ? ((obtained / max) * 100).toFixed(2) : "0.00";
  let grade = "F";
  if (percent >= 85) grade = "A+";
  else if (percent >= 70) grade = "A";
  else if (percent >= 55) grade = "B";
  else if (percent >= 40) grade = "C";
  const status = subjects.length && subjects.every(s => Number(s.marks) >= 33) ? "PASS" : "FAIL";
  return { max, obtained, percent, grade, status };
}

// ---------------- CONTACT INFO MODAL ----------------
function openContactModal() {
  document.getElementById("contactModal").classList.remove("hidden");
}
window.openContactModal = openContactModal;

function closeContactModal() {
  document.getElementById("contactModal").classList.add("hidden");
}
window.closeContactModal = closeContactModal;

// ---------------- RESULT PORTAL ----------------
async function handleResultLookup(e) {
  e.preventDefault();
  const roll = document.getElementById("res-roll").value.trim().toUpperCase();
  const pass = document.getElementById("res-pass").value.trim();

  const snap = await getDoc(doc(db, "students", roll));
  if (!snap.exists()) {
    alert("Roll Number nahi mila!");
    return;
  }

  const student = snap.data();
  if (student.pass !== pass) {
    alert("Galat password!");
    return;
  }
  if (!student.subjects || student.subjects.length === 0) {
    alert("Is student ka result abhi upload nahi hua hai!");
    return;
  }
  renderMarksheet(student);
}
window.handleResultLookup = handleResultLookup;

function renderMarksheet(student) {
  document.getElementById("result-login-box").classList.add("hidden");
  document.getElementById("marksheet-container").classList.remove("hidden");

  document.getElementById("ms-name").textContent = student.name;
  document.getElementById("ms-roll").textContent = student.roll;
  document.getElementById("ms-batch").textContent = student.batch;
  document.getElementById("ms-session").textContent = student.session || "Pending";

  const tbody = document.getElementById("ms-subjects-body");
  tbody.innerHTML = "";
  (student.subjects || []).forEach(sub => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${sub.name}</td>
      <td>100</td>
      <td>${sub.marks}</td>
      <td>${Number(sub.marks) >= 33 ? '<b style="color:green">PASS</b>' : '<b style="color:red">FAIL</b>'}</td>
    `;
    tbody.appendChild(tr);
  });

  const stats = calculateStats(student.subjects);
  document.getElementById("ms-total").textContent = `${stats.obtained} / ${stats.max}`;
  document.getElementById("ms-percent").textContent = stats.percent;
  document.getElementById("ms-grade").textContent = stats.grade;
  document.getElementById("ms-status").textContent = stats.status;

  const qrContainer = document.getElementById("ms-qrcode");
  qrContainer.innerHTML = "";
  const verifyUrl = `${window.location.origin}${window.location.pathname}?roll=${encodeURIComponent(student.roll)}&verify=1`;
  new QRCode(qrContainer, {
    text: verifyUrl,
    width: 90,
    height: 90
  });
}

function closeMarksheet() {
  document.getElementById("marksheet-container").classList.add("hidden");
  document.getElementById("result-login-box").classList.remove("hidden");
}
window.closeMarksheet = closeMarksheet;

// ---------------- STUDENT PORTAL ----------------
async function handleStudentLogin(e) {
  e.preventDefault();
  const id = document.getElementById("stu-id").value.trim().toUpperCase();
  const pass = document.getElementById("stu-pass").value.trim();

  const snap = await getDoc(doc(db, "students", id));
  if (!snap.exists() || snap.data().pass !== pass) {
    alert("Invalid Student ID or Password!");
    return;
  }

  activeStudent = snap.data();
  document.getElementById("student-login-box").classList.add("hidden");
  document.getElementById("student-dashboard").classList.remove("hidden");
  document.getElementById("stu-welcome").textContent = `Welcome, ${activeStudent.name}!`;
  document.getElementById("stu-dash-batch").textContent = activeStudent.batch;
  document.getElementById("stu-dash-roll").textContent = activeStudent.roll;

  await renderStudentNotes(activeStudent.batch);
}
window.handleStudentLogin = handleStudentLogin;

async function renderStudentNotes(batch) {
  const list = document.getElementById("student-notes-list");
  const q = query(collection(db, "notes"), where("batch", "==", batch));
  const snap = await getDocs(q);

  if (snap.empty) {
    list.innerHTML = `<div class="card"><p class="muted">No notes uploaded for ${batch} yet.</p></div>`;
    return;
  }

  list.innerHTML = snap.docs.map(d => {
    const n = d.data();
    return `
      <div class="card note-card">
        <h4>${n.title}</h4>
        <p class="muted" style="margin-top:6px;margin-bottom:0;">${n.desc}</p>
        ${n.link ? `<a href="${n.link}" target="_blank" rel="noopener">Open Study Material →</a>` : ""}
      </div>
    `;
  }).join("");
}

function openOwnResult() {
  if (!activeStudent) return;
  if (!activeStudent.subjects || activeStudent.subjects.length === 0) {
    alert("Aapka result abhi publish nahi hua hai.");
    return;
  }
  showSection("result-portal");
  renderMarksheet(activeStudent);
}
window.openOwnResult = openOwnResult;

function logoutStudent() {
  activeStudent = null;
  document.getElementById("student-dashboard").classList.add("hidden");
  document.getElementById("student-login-box").classList.remove("hidden");
}
window.logoutStudent = logoutStudent;

// ---------------- ADMIN PORTAL (FIREBASE AUTH) ----------------
async function handleAdminLogin(e) {
  e.preventDefault();
  const email = document.getElementById("adm-user").value.trim();
  const pass = document.getElementById("adm-pass").value.trim();
  try {
    await signInWithEmailAndPassword(auth, email, pass);
  } catch (err) {
    alert("Admin login failed: " + err.message);
  }
}
window.handleAdminLogin = handleAdminLogin;

async function logoutAdmin() {
  await signOut(auth);
}
window.logoutAdmin = logoutAdmin;

onAuthStateChanged(auth, async (user) => {
  if (user) {
    document.getElementById("admin-login-box").classList.add("hidden");
    document.getElementById("admin-dashboard").classList.remove("hidden");
    await renderAdminTables();
  } else {
    document.getElementById("admin-dashboard").classList.add("hidden");
    document.getElementById("admin-login-box").classList.remove("hidden");
  }
});

// 1. Separate Student Login Creation (No Marks Required)
async function registerStudent(e) {
  e.preventDefault();
  const roll = document.getElementById("reg-roll").value.trim().toUpperCase();
  const pass = document.getElementById("reg-pass").value.trim();
  const name = document.getElementById("reg-name").value.trim();
  const batch = document.getElementById("reg-batch").value;

  const existing = cachedStudents.find(st => st.roll === roll);

  await setDoc(doc(db, "students", roll), {
    roll,
    pass,
    name,
    batch,
    session: existing?.session || "Pending",
    subjects: existing?.subjects || []
  });

  e.target.reset();
  await renderAdminTables();
  alert(`Student ${roll} ka login ready ho gaya!`);
}
window.registerStudent = registerStudent;

// 2. Fetch Student Info by Roll No for Result Update
async function fetchStudentForResult() {
  const roll = document.getElementById("res-admin-roll").value.trim().toUpperCase();
  if (!roll) {
    alert("Pehle Roll No daalo!");
    return;
  }

  const snap = await getDoc(doc(db, "students", roll));
  if (!snap.exists()) {
    document.getElementById("fetched-student-info").classList.add("hidden");
    alert("Is Roll No ka koi student nahi mila! Pehle upar Student Login banao.");
    return;
  }

  const s = snap.data();
  document.getElementById("fetched-name").textContent = s.name;
  document.getElementById("fetched-batch").textContent = s.batch;
  document.getElementById("fetched-student-info").classList.remove("hidden");

  document.getElementById("res-admin-session").value = s.session && s.session !== "Pending" ? s.session : "";
  document.getElementById("res-admin-marks").value = (s.subjects || []).map(sub => `${sub.name}:${sub.marks}`).join(", ");
}
window.fetchStudentForResult = fetchStudentForResult;

// 3. Update Only Test Name & Marks
async function updateStudentMarks(e) {
  e.preventDefault();
  const roll = document.getElementById("res-admin-roll").value.trim().toUpperCase();
  if (!roll) {
    alert("Pehle Roll No daalo aur Fetch Student dabao!");
    return;
  }

  const existing = cachedStudents.find(st => st.roll === roll);
  if (!existing) {
    alert("Pehle Fetch Student dabao ya Student Login create karo!");
    return;
  }

  const session = document.getElementById("res-admin-session").value.trim();
  const marksRaw = document.getElementById("res-admin-marks").value.trim();

  const subjects = marksRaw.split(",").map(item => {
    const [subName, subMarks] = item.split(":");
    return { name: (subName || "Subject").trim(), marks: Number((subMarks || 0).trim()) };
  });

  await setDoc(doc(db, "students", roll), {
    ...existing,
    session,
    subjects
  });

  e.target.reset();
  document.getElementById("res-admin-roll").value = "";
  document.getElementById("fetched-student-info").classList.add("hidden");
  await renderAdminTables();
  alert(`${roll} ka result (${session}) update ho gaya!`);
}
window.updateStudentMarks = updateStudentMarks;

function editStudent(roll) {
  const s = cachedStudents.find(st => st.roll === roll);
  if (!s) return;

  document.getElementById("reg-roll").value = s.roll;
  document.getElementById("reg-pass").value = s.pass;
  document.getElementById("reg-name").value = s.name;
  document.getElementById("reg-batch").value = s.batch;

  document.getElementById("res-admin-roll").value = s.roll;
  document.getElementById("fetched-name").textContent = s.name;
  document.getElementById("fetched-batch").textContent = s.batch;
  document.getElementById("fetched-student-info").classList.remove("hidden");
  document.getElementById("res-admin-session").value = s.session && s.session !== "Pending" ? s.session : "";
  document.getElementById("res-admin-marks").value = (s.subjects || []).map(sub => `${sub.name}:${sub.marks}`).join(", ");

  window.scrollTo({ top: 0, behavior: "smooth" });
}
window.editStudent = editStudent;

async function deleteStudent(roll) {
  if (!confirm(`Delete student ${roll}?`)) return;
  await deleteDoc(doc(db, "students", roll));
  await renderAdminTables();
}
window.deleteStudent = deleteStudent;

async function saveNote(e) {
  e.preventDefault();
  const batch = document.getElementById("n-batch").value;
  const title = document.getElementById("n-title").value.trim();
  const desc = document.getElementById("n-desc").value.trim();
  const link = document.getElementById("n-link").value.trim();

  await addDoc(collection(db, "notes"), { batch, title, desc, link, createdAt: Date.now() });
  e.target.reset();
  await renderAdminTables();
  alert("Note live publish ho gaya!");
}
window.saveNote = saveNote;

async function deleteNote(id) {
  await deleteDoc(doc(db, "notes", id));
  await renderAdminTables();
}
window.deleteNote = deleteNote;

async function renderAdminTables() {
  const stuSnap = await getDocs(collection(db, "students"));
  cachedStudents = stuSnap.docs.map(d => d.data());

  const tbody = document.getElementById("admin-students-body");
  tbody.innerHTML = cachedStudents.map(s => {
    const hasMarks = Array.isArray(s.subjects) && s.subjects.length > 0;
    const stats = calculateStats(s.subjects);
    return `
      <tr>
        <td><b>${s.roll}</b></td>
        <td>${s.name}</td>
        <td>${s.batch}</td>
        <td>${s.pass}</td>
        <td>${s.session || "Pending"}</td>
        <td>${hasMarks ? `${stats.percent}% (${stats.grade})` : "Pending"}</td>
        <td>
          <button class="btn btn-primary btn-sm" onclick="editStudent('${s.roll}')">Edit</button>
          <button class="btn btn-danger" onclick="deleteStudent('${s.roll}')">Delete</button>
        </td>
      </tr>
    `;
  }).join("");

  const notesSnap = await getDocs(query(collection(db, "notes"), orderBy("createdAt", "desc")));
  const notesDiv = document.getElementById("admin-notes-list");
  notesDiv.innerHTML = notesSnap.docs.map(d => {
    const n = d.data();
    return `
      <div class="card note-card">
        <span class="tag" style="margin-top:0;margin-bottom:8px;">${n.batch}</span>
        <h4>${n.title}</h4>
        <p class="muted" style="margin-top:4px;margin-bottom:10px;">${n.desc}</p>
        <button class="btn btn-danger" onclick="deleteNote('${d.id}')">Delete Note</button>
      </div>
    `;
  }).join("");
}

// ---------------- ADMISSION FORM & PRINT SLIP ----------------
function printAdmissionSlip() {
  document.body.classList.add("printing-admission");
  window.print();
  document.body.classList.remove("printing-admission");
}
window.printAdmissionSlip = printAdmissionSlip;

document.getElementById("admissionForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const admissionData = {
    admNo: "ACI-" + Date.now().toString().slice(-5),
    name: document.getElementById("admName").value.trim(),
    fatherName: document.getElementById("admFather").value.trim(),
    mobile: document.getElementById("admMobile").value.trim(),
    dob: document.getElementById("admDob").value,
    course: document.getElementById("admCourse").value,
    batch: document.getElementById("admBatch").value.trim(),
    address: document.getElementById("admAddress").value.trim(),
    feePaid: document.getElementById("admFeePaid").value.trim(),
    date: new Date().toLocaleDateString("en-IN"),
    session: "2027-28"
  };

  try {
    await addDoc(collection(db, "admissions"), admissionData);

    document.getElementById("printAdmissionContent").innerHTML = `
      <p><strong>Admission No:</strong> ${admissionData.admNo} &nbsp;&nbsp; <strong>Date:</strong> ${admissionData.date}</p>
      <p><strong>Student Name:</strong> ${admissionData.name}</p>
      <p><strong>Father's Name:</strong> ${admissionData.fatherName}</p>
      <p><strong>Date of Birth:</strong> ${admissionData.dob}</p>
      <p><strong>Mobile No:</strong> ${admissionData.mobile}</p>
      <p><strong>Course:</strong> ${admissionData.course}</p>
      <p><strong>Batch Timing:</strong> ${admissionData.batch}</p>
      <p><strong>Address:</strong> ${admissionData.address}</p>
      <p><strong>Fee Paid Today:</strong> ₹${admissionData.feePaid}</p>
    `;

    document.getElementById("printAdmissionArea").classList.remove("hidden");
    document.getElementById("admissionForm").reset();
    alert("Admission saved! Ab Print Form button daba kar print nikal lo.");
  } catch (err) {
    alert("Save karne mein error: " + err.message);
  }
});

// ---------------- AUTO QR VERIFICATION ON PAGE LOAD ----------------
window.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const qrRoll = params.get("roll");
  if (!qrRoll) return;

  const snap = await getDoc(doc(db, "students", qrRoll.trim().toUpperCase()));
  if (snap.exists() && snap.data().subjects?.length) {
    showSection("result-portal");
    renderMarksheet(snap.data());
  }
});
