/* coded using loadAllUsers_AI based on old code that was used in a different project*/

'use strict'; 
let session_user_ = null;  // populated on page load
let all_roles_     = [];   // populated for admin only
let edit_row_id_   = null; // tracks which row is in edit-mode

async function init_() {
    // Get session
    const res_ = await fetch('/api/sessionUser');
    if (!res_.ok) { window.location.href = '/'; return; }
    session_user_ = await res_.json();

    // Render header
    document.getElementById('header_name_').textContent =
        `${session_user_.firstname_} ${session_user_.lastname_}`;

    const badge_   = document.getElementById('header_role_badge_');
    const role_    = session_user_.role_ ?? 'student';
    badge_.textContent = role_;
    badge_.className   = `badge_role_ role_${role_}`;

    // Show correct section
    if (role_ === 'admin') {
        await loadRoles_();
        await loadAllUsers_('admin');
        document.getElementById('section_admin_').classList.remove('hidden_');
    } else if (role_ === 'IT-department') {
        await dataInfo_('teacher');
        document.getElementById('section_IT').classList.remove('hidden_');
    } else {
        await loadMyInfo_();
        document.getElementById('section_student_').classList.remove('hidden_');
    }
}

/*  
─────────────────────────────────────────────────────────────
    ROLES
─────────────────────────────────────────────────────────────
*/
async function loadRoles_() {
    const res_  = await fetch('/api/roles_');
    if (!res_.ok) return;
    all_roles_  = await res_.json();
 
    const sel_  = document.getElementById('new_role_');
    all_roles_.forEach(r_ => {
        const opt_       = document.createElement('option');
        opt_.value       = r_.rolle_id;
        opt_.textContent = r_.navn;
        sel_.appendChild(opt_);
    });
}

/* 
─────────────────────────────────────────────────────────────
    LOAD ALL USERS
─────────────────────────────────────────────────────────────
 */

async function loadAllUsers_(view_) {
    const res_   = await fetch('/api/users_');
    if (!res_.ok) return;
    const users_ = await res_.json();

    if (view_ === 'admin') {
        renderAdminTable_(users_);
    } else {
        renderTeacherTable_(users_);
    }
}


async function dataInfo_(view_) {
    const res_   = await fetch('/api/dataInfo_');
    if (!res_.ok) return;
    const info_ = await res_.json();

    if (view_ === 'IT-department') {
        renderAdminTable_(info_);
    } else {
        renderTeacherTable_(info_);
    }
}

// async function dataInfo_() { // removed unused view_ parameter
//     const res_   = await fetch('/api/dataInfo_');
//     if (!res_.ok) return;
//     const info_ = await res_.json();
//     renderITTable_(info_); // was calling wrong render functions
// }

/* ─────────────────────────────────────────────────────────────
    ADMIN TABLE
─────────────────────────────────────────────────────────────
*/
function renderAdminTable_(users_) {
    const tbody_ = document.getElementById('admin_tbody_');
    tbody_.innerHTML = '';

    users_.forEach(u_ => {
        const tr_ = document.createElement('tr');
        tr_.id    = `row_${u_.bruker_id}`;
        tr_.innerHTML = rowHTML_(u_);
        tbody_.appendChild(tr_);
    });
}

function rowHTML_(u_) {
    const role_label_ = u_.rolle_navn ?? '—';
    const role_class_ =
        u_.rolle_navn === 'admin'   ? 'role_admin'   :
        u_.rolle_navn === 'teacher' ? 'role_teacher' : 'role_student';

    return `
        <td style="color:var(--muted);font-family:var(--mono);font-size:.75rem">${u_.bruker_id}</td>
        <td>${u_.fornavn}</td>
        <td>${u_.etternavn}</td>
        <td style="font-family:var(--mono);font-size:.8rem">${u_.brukernavn}</td>
        <td>${u_.epost ?? '—'}</td>
        <td><span class="role_pill_ ${role_class_}">${role_label_}</span></td>
        <td style="display:flex;gap:.5rem;flex-wrap:wrap">
            <button class="btn_ btn_ghost_ btn_small_" onclick="startEdit_(${u_.bruker_id})">Edit</button>
            <button class="btn_ btn_danger_ btn_small_" onclick="deleteUser_(${u_.bruker_id})">Delete</button>
        </td>
    `;
}

function startEdit_(id_) {
    // Cancel any open edit first
    if (edit_row_id_ !== null) cancelEdit_();
    edit_row_id_ = id_;

    const tr_    = document.getElementById(`row_${id_}`);
    const cells_ = tr_.querySelectorAll('td');

    // Build role options
    const role_opts_ = all_roles_.map(r_ =>
        `<option value="${r_.rolle_id}">${r_.navn}</option>`
    ).join('');

    tr_.innerHTML = `
        <td style="color:var(--muted);font-family:var(--mono);font-size:.75rem">${id_}</td>
        <td class="edit_inline_"><input id="edit_fn_"   value="${cells_[1].textContent.trim()}"></td>
        <td class="edit_inline_"><input id="edit_ln_"   value="${cells_[2].textContent.trim()}"></td>
        <td style="font-family:var(--mono);font-size:.8rem">${cells_[3].textContent.trim()}</td>
        <td class="edit_inline_"><input id="edit_em_"   value="${cells_[4].textContent.trim() === '—' ? '' : cells_[4].textContent.trim()}"></td>
        <td class="edit_inline_">
            <select id="edit_role_">${role_opts_}</select>
        </td>
        <td style="display:flex;gap:.5rem;flex-wrap:wrap">
            <button class="btn_ btn_success_ btn_small_" onclick="saveEdit_(${id_})">Save</button>
            <button class="btn_ btn_ghost_ btn_small_"   onclick="cancelEdit_()">Cancel</button>
        </td>
    `;
}

function cancelEdit_() {
    loadAllUsers_('admin'); // re-render entire table to reset
    edit_row_id_ = null;
}

async function saveEdit_(id_) {
    const body_ = {
        firstname_ : document.getElementById('edit_fn_').value.trim(),
        lastname_  : document.getElementById('edit_ln_').value.trim(),
        email_     : document.getElementById('edit_em_').value.trim(),
        roleId_    : document.getElementById('edit_role_').value,
    };

    const res_ = await fetch(`/api/updateUser_/${id_}`, {
        method  : 'PUT',
        headers : { 'Content-Type': 'application/json' },
        body    : JSON.stringify(body_),
    });

    const data_ = await res_.json();
    showMsg_('edit_msg_', data_.message, res_.ok);
    edit_row_id_ = null;
    await loadAllUsers_('admin');
}

async function deleteUser_(id_) {
    if (!confirm('Delete this user? This cannot be undone.')) return;

    const res_ = await fetch(`/api/deleteUser_/${id_}`, { method: 'DELETE' });
    const data_ = await res_.json();
    showMsg_('edit_msg_', data_.message, res_.ok);
    await loadAllUsers_('admin');
}

/* 
─────────────────────────────────────────────────────────────
    TEACHER TABLE (read-only)
─────────────────────────────────────────────────────────────
*/

// function renderTeacherTable_(users_) {
//     const tbody_ = document.getElementById('teacher_tbody_');
//     tbody_.innerHTML = '';
    
//     users_.forEach(u_ => {
//         const role_class_ =
//             u_.rolle_navn === 'admin'   ? 'role_admin'   :
//             u_.rolle_navn === 'teacher' ? 'role_teacher' : 'role_student';

//         const tr_ = document.createElement('tr');
//         tr_.innerHTML = `
//             <td>${u_.fornavn}</td>
//             <td>${u_.etternavn}</td>
//             <td style="font-family:var(--mono);font-size:.8rem">${u_.brukernavn}</td>
//             <td>${u_.epost ?? '—'}</td>
//             <td><span class="role_pill_ ${role_class_}">${u_.rolle_navn ?? '—'}</span></td>
//         `;
//         tbody_.appendChild(tr_);
//     });
// }

function renderITTable_(info_) {
    const tbody_ = document.getElementById('teacher_tbody_');
    tbody_.innerHTML = '';
    
    users_.forEach(u_ => {
        const role_class_ =
            u_.rolle_navn === 'admin'   ? 'role_admin'   :
            u_.rolle_navn === 'teacher' ? 'role_teacher' : 'role_student';

        const tr_ = document.createElement('tr');
        tr_.innerHTML = `
            <td>${u_.fornavn}</td>
            <td>${u_.etternavn}</td>
            <td style="font-family:var(--mono);font-size:.8rem">${u_.brukernavn}</td>
            <td>${u_.epost ?? '—'}</td>
            <td><span class="role_pill_ ${role_class_}">${u_.rolle_navn ?? '—'}</span></td>
        `;
        tbody_.appendChild(tr_);
    });
}
/* 
─────────────────────────────────────────────────────────────
    CREATE USER (admin)
─────────────────────────────────────────────────────────────
*/

async function createUser_() {
    const body_ = {
        firstname_ : document.getElementById('new_firstname_').value.trim(),
        lastname_  : document.getElementById('new_lastname_').value.trim(),
        // username_  : document.getElementById('new_username_').value.trim(),
        password_  : document.getElementById('new_password_').value,
        email_     : document.getElementById('new_email_').value.trim(),
        roleId_    : document.getElementById('new_role_').value,
    };

    if (!body_.firstname_ || !body_.lastname_ /*|| !body_.username_ */|| !body_.password_) {
        showMsg_('create_msg_', 'First name, last name and password are required', false);
        return;
    }
    

    const res_  = await fetch('/api/createUser_', {
        method  : 'POST',
        headers : { 'Content-Type': 'application/json' },
        body    : JSON.stringify(body_),
    });
    const data_ = await res_.json();
    showMsg_('create_msg_', data_.message, res_.ok);

    if (res_.ok) {
        // Clear form
        ['new_firstname_','new_lastname_','new_username_','new_password_','new_email_'].forEach(id_ => {
            document.getElementById(id_).value = '';
        });
        document.getElementById('new_role_').selectedIndex = 0;
        await loadAllUsers_('admin');
    }
}

/*
─────────────────────────────────────────────────────────────
    STUDENT — OWN INFO
─────────────────────────────────────────────────────────────
*/

async function loadMyInfo_() {
    const res_  = await fetch('/api/myInfo_');
    if (!res_.ok) return;
    const u_    = await res_.json();

    document.getElementById('my_firstname_').value = u_.fornavn   ?? '';
    document.getElementById('my_lastname_').value  = u_.etternavn ?? '';
    document.getElementById('my_username_').value  = u_.brukernavn;
    document.getElementById('my_email_').value     = u_.epost     ?? '';
    document.getElementById('my_role_').value      = u_.rolle_navn ?? 'student';
}

async function saveMyInfo_() {
    const body_ = {
        firstname_ : document.getElementById('my_firstname_').value.trim(),
        lastname_  : document.getElementById('my_lastname_').value.trim(),
        email_     : document.getElementById('my_email_').value.trim(),
    };

    const res_  = await fetch('/api/updateMyInfo_', {
        method  : 'PUT',
        headers : { 'Content-Type': 'application/json' },
        body    : JSON.stringify(body_),
    });
    const data_ = await res_.json();
    showMsg_('my_msg_', data_.message, res_.ok);
}

/* ─────────────────────────────────────────────────────────────
    LOGOUT
─────────────────────────────────────────────────────────────
*/

async function logout_() {
    await fetch('/logout_', { method: 'POST' });
    window.location.href = '/';
}

/* ─────────────────────────────────────────────────────────────
    HELPER — show feedback message
─────────────────────────────────────────────────────────────
*/

function showMsg_(el_id_, text_, is_ok_) {
    const el_         = document.getElementById(el_id_);
    el_.textContent   = text_;
    el_.className     = `msg_ ${is_ok_ ? 'msg_ok_' : 'msg_err_'}`;
    el_.style.display = 'inline-block';
    setTimeout(() => { el_.style.display = 'none'; }, 4000);
}

// ─────────────────────────────────────────────────────────────

init_();