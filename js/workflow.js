/**
 * Hospital Discharge Workflow Engine v4.0 (Secure & Assigned)
 * Handles distributed state, biometrics sim, and premium features.
 */

class WorkflowApp {
    constructor() {
        // Initial State
        this.state = {
            status: 'ADMITTED', // ADMITTED, PROCESSING, READY, SIGNED, DISCHARGED
            startTime: null,
            assignedDoctor: 'Dr. Sarah Smith',
            assignedNurse: 'Nurse Jessica',
            tasks: {
                ai: { status: 'idle', progress: 0, duration: 5000 },
                billing: { status: 'idle', progress: 0, duration: 8000 },
                pharmacy: { status: 'idle', progress: 0, duration: 12000 },
                education: { status: 'idle', progress: 0, duration: 20000 }
            },
            nurseChecks: 0,
            scannedRx: false,
            whatsappSent: false
        };

        // Cache DOM elements (Safe Selectors)
        this.els = {
            // Doctor Page Elements
            triggerBtn: document.getElementById('triggerBtn'),
            timerDisplay: document.getElementById('timerDisplay'),
            finalBtn: document.getElementById('btnFinalSignoff'),
            statusBadge: document.getElementById('statusBadge'),
            checkAllReady: document.getElementById('checkAllReady'),

            // Nurse Page Elements
            nursePatientCard: document.getElementById('nursePatientCard'),
            emptyState: document.getElementById('emptyState'),
            nurseStatusBadge: document.getElementById('nurseStatusBadge'),
            nursePharmaInfo: document.getElementById('nursePharmaInfo'),
            nurseAiInfo: document.getElementById('nurseAiInfo'),
            finalCheckSection: document.getElementById('finalCheckSection'),
            dischargeBtn: document.getElementById('dischargeBtn'),
            scanZone: document.getElementById('scanZone'),
            scanLine: document.getElementById('scanLine'),
            scanResult: document.getElementById('scanResult'),
            scanContent: document.getElementById('scanContent'),
            whatsappModal: document.getElementById('whatsappModal'),

            // Tracks (Doctor Page)
            ai: { bg: document.getElementById('barAi'), dot: document.getElementById('dotAi'), time: document.getElementById('timeAi'), btn: document.getElementById('btnAi') },
            bill: { bg: document.getElementById('barBill'), dot: document.getElementById('dotBill'), time: document.getElementById('timeBill') },
            pharma: { bg: document.getElementById('barPharma'), dot: document.getElementById('dotPharma'), time: document.getElementById('timePharma') },
            edu: { bg: document.getElementById('barEdu'), dot: document.getElementById('dotEdu'), time: document.getElementById('timeEdu') }
        };

        this.loadState();
        this.render();
    }

    /* --- ACTIONS --- */

    startDischarge() {
        if (this.state.status !== 'ADMITTED') return;
        this.updateState({ status: 'PROCESSING', startTime: Date.now() });
        this.showToast('Discharge Protocol Initiated', 'success');

        // Start Parallel Tasks
        this.runTask('ai');
        this.runTask('billing');
        this.runTask('pharmacy');
        this.runTask('education');
    }

    runTask(key) {
        this.state.tasks[key].status = 'running';
        this.updateUI(key);

        const duration = this.state.tasks[key].duration;
        let elapsed = 0;
        const interval = 100;

        const timer = setInterval(() => {
            elapsed += interval;
            const progress = Math.min((elapsed / duration) * 100, 100);
            this.state.tasks[key].progress = progress;

            // Update width if on doctor page
            const el = this.els[key];
            if (el && el.bg) el.bg.style.width = `${progress}%`;

            if (elapsed >= duration) {
                clearInterval(timer);
                this.completeTask(key);
            }
        }, interval);
    }

    completeTask(key) {
        this.state.tasks[key].status = 'done';
        this.state.tasks[key].progress = 100;

        let msg = '';
        if (key === 'billing') msg = 'Finance Approved';
        if (key === 'pharmacy') msg = 'Meds Sent to Floor';
        if (key === 'education') msg = 'Patient Education Sent';

        if (msg) this.showToast(msg, 'success');

        this.saveState();
        this.render();
        this.checkAllReady();
    }

    approveAiDraft() {
        // Called from Doctor Modal
        const modal = document.getElementById('draftModal');
        if (modal) modal.classList.remove('active');
        document.body.style.overflow = '';

        this.state.tasks.ai.status = 'approved';
        this.showToast('Clinical Summary Signed', 'success');
        this.checkAllReady();
        this.saveState();
        this.render();
    }

    checkAllReady() {
        const t = this.state.tasks;
        if (t.ai.status === 'approved' && t.billing.status === 'done' && t.pharmacy.status === 'done' && t.education.status === 'done') {
            if (this.state.status === 'PROCESSING') {
                this.updateState({ status: 'READY' });
                this.showToast('All Tasks Ready for Final Sign-off', 'warning');
            }
        }
    }

    finalSignoff() {
        // New V4 Logic: Prompt for Password first
        if (this.state.status !== 'READY') return;

        const pwd = prompt("🔐 SECURE SIGN-OFF\nPlease enter your physician password to authorize discharge:");

        if (pwd === '1234') { // Simple demo password
            this.updateState({ status: 'SIGNED' });
            this.showToast('Discharge Authorized. Sent to Nurse Stn.', 'success');
        } else if (pwd !== null) {
            this.showToast('Incorrect Password. Authorization Failed.', 'warning');
        }
    }



    checkNurseItem(checkbox) {
        if (checkbox.checked) this.state.nurseChecks++;
        else this.state.nurseChecks--;

        if (this.els.dischargeBtn) {
            this.els.dischargeBtn.disabled = this.state.nurseChecks < 3;
        }
    }

    completeDischarge() {
        this.updateState({ status: 'DISCHARGED', whatsappSent: true });
        // Sim WhatsApp
        if (this.els.whatsappModal) {
            this.els.whatsappModal.classList.add('active');
        } else {
            this.showToast('Discharge Complete!', 'success');
            setTimeout(() => window.location.reload(), 2000);
        }
    }

    /* --- RENDERING --- */

    updateState(updates) {
        this.state = { ...this.state, ...updates };
        this.saveState();
        this.render();
    }

    updateUI(key) {
        // Updates progress bars on Doctor Page
        const task = this.state.tasks[key];
        const el = this.els[key];

        if (!el || !el.time) return; // Not on doctor page or missing el

        if (task.status === 'running') {
            el.time.textContent = 'processing...';
            if (el.dot) { el.dot.className = 'w-2 h-2 rounded-full bg-yellow-400 animate-pulse'; }
        } else if (task.status === 'done' || task.status === 'approved') {
            el.time.textContent = 'completed';
            if (el.dot) { el.dot.className = 'w-2 h-2 rounded-full bg-green-500'; }
            if (el.bg) el.bg.style.width = '100%';
        } else {
            el.time.textContent = 'pending';
            if (el.dot) { el.dot.className = 'w-2 h-2 rounded-full bg-gray-300'; }
            if (el.bg) el.bg.style.width = '0%';
        }

        // Enable Review Button
        if (key === 'ai' && task.status === 'done' && el.btn) {
            el.btn.disabled = false;
            el.btn.textContent = 'Review Draft';
            el.btn.classList.add('btn-primary');
            el.btn.classList.remove('btn-secondary');
        } else if (key === 'ai' && task.status === 'approved' && el.btn) {
            el.btn.disabled = true;
            el.btn.textContent = '✓ Approved';
            el.btn.classList.remove('btn-primary');
            el.btn.classList.add('badge', 'green'); // Visual change
            el.btn.style.width = 'auto'; // Adjust constraints
        }
    }

    render() {
        const s = this.state;

        // --- DOCTOR PAGE UPDATES ---
        if (this.els.statusBadge) {
            this.els.statusBadge.textContent = s.status;
            // Update Track UIs
            Object.keys(s.tasks).forEach(key => this.updateUI(key));

            // Trigger Button State
            if (s.status !== 'ADMITTED') {
                this.els.triggerBtn.disabled = true;
                this.els.triggerBtn.textContent = 'Protocol Running';
                if (this.els.timerDisplay) this.els.timerDisplay.textContent = 'Active: ' + Math.floor((Date.now() - s.startTime) / 1000) + 's';
            } else {
                this.els.triggerBtn.textContent = '⚡ Start Discharge Protocol';
                if (this.els.timerDisplay) this.els.timerDisplay.textContent = 'Protocol Inactive';
            }

            // Checkbox for final Signoff
            if (s.status === 'READY') {
                if (this.els.checkAllReady) {
                    this.els.checkAllReady.checked = true;
                    this.els.checkAllReady.className = 'w-6 h-6 accent-teal-600 rounded-lg';
                }
                this.els.finalBtn.disabled = false;
                this.els.finalBtn.classList.remove('bg-slate-800');
                this.els.finalBtn.classList.add('bg-teal-700', 'animate-pulse');
            } else if (s.status === 'SIGNED' || s.status === 'DISCHARGED') {
                if (this.els.checkAllReady) this.els.checkAllReady.checked = true;
                this.els.finalBtn.disabled = true;
                this.els.finalBtn.textContent = '✓ Authorized';
                this.els.finalBtn.classList.remove('animate-pulse');
            }
        }

        // --- NURSE PAGE UPDATES ---
        if (this.els.nursePatientCard) {

            if (s.status === 'DISCHARGED' && !s.whatsappSent) {
                // Transition state
            }
            else if (s.status === 'DISCHARGED') {
                this.els.nursePatientCard.classList.add('hidden');
                this.els.emptyState.classList.remove('hidden');
            } else {
                this.els.nursePatientCard.classList.remove('hidden');
                this.els.emptyState.classList.add('hidden');
            }

            // Update Badge
            if (this.els.nurseStatusBadge) {
                if (s.status === 'SIGNED') {
                    this.els.nurseStatusBadge.className = 'badge green';
                    this.els.nurseStatusBadge.textContent = 'Ready for Exit';
                    if (this.els.finalCheckSection) this.els.finalCheckSection.classList.remove('hidden');
                } else if (s.status === 'READY') {
                    this.els.nurseStatusBadge.className = 'badge blue';
                    this.els.nurseStatusBadge.textContent = 'Waiting Dr. Signoff';
                } else {
                    this.els.nurseStatusBadge.className = 'badge orange';
                    this.els.nurseStatusBadge.textContent = 'Processing...';
                }
            }

            // Update Status Indicators
            if (this.els.nursePharmaInfo) {
                if (s.tasks.pharmacy.status === 'done')
                    this.els.nursePharmaInfo.textContent = 'Ready (Bin 4)';
                else
                    this.els.nursePharmaInfo.textContent = 'Dispensing...';
            }
            if (this.els.nurseAiInfo) {
                if (s.tasks.ai.status === 'approved')
                    this.els.nurseAiInfo.textContent = 'Approved';
                else
                    this.els.nurseAiInfo.textContent = 'Pending Review';
            }

            // Scan State
            if (this.els.scanZone) {
                if (s.scannedRx) {
                    this.els.scanContent.classList.add('hidden');
                    this.els.scanLine.style.display = 'none';
                    this.els.scanResult.classList.remove('hidden');
                    this.els.scanZone.classList.add('bg-green-50', 'border-green-200');
                    this.els.scanZone.onclick = null; // Disable click
                }
            }
        }
    }

    showToast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `p-4 rounded-2xl shadow-lg flex items-center gap-3 animate-enter bg-white border border-gray-100 min-w-[320px] backdrop-blur-md bg-white/90`;

        let iconColor = 'text-gray-500';
        if (type === 'success') iconColor = 'text-green-500';
        if (type === 'warning') iconColor = 'text-amber-500';

        toast.innerHTML = `<div class="w-2 h-2 rounded-full ${iconColor.replace('text-', 'bg-')}"></div><span class="text-sm font-semibold text-gray-700">${message}</span>`;
        if (type === 'success') toast.style.borderLeft = '4px solid #10b981';

        container.appendChild(toast);
        setTimeout(() => toast.remove(), 4000);
    }

    saveState() { localStorage.setItem('nexcare_workflow_v1', JSON.stringify(this.state)); }
    loadState() {
        const saved = localStorage.getItem('nexcare_workflow_v1');
        if (saved) this.state = JSON.parse(saved);
        // FORCE OVERRIDE for V4 updates if old state persists
        if (!this.state.assignedDoctor) {
            this.state.assignedDoctor = 'Dr. Sarah Smith';
            this.state.assignedNurse = 'Nurse Jessica';
        }
    }
    resetDemo() { localStorage.removeItem('nexcare_workflow_v1'); window.location.reload(); }
}

// Init
document.addEventListener("DOMContentLoaded", () => {
    window.workflowApp = new WorkflowApp();
});
