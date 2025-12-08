// ==========================================
// 🚀 CONFIGURACIÓN GLOBAL
// ==========================================
const API_URL = 'https://yareni-capsulas.onrender.com'; // Tu servidor Python

// 1. VERIFICACIÓN DE SEGURIDAD (Permiso para entrar)
// Si no hay token, lo mandamos directo al login
const token = localStorage.getItem('capsula_token');
if (!token) {
    window.location.href = 'login.html';
}

// Helper para enviar el Token en cada petición
const getAuthHeaders = () => ({
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
});

// ==========================================
// 🧠 INICIO DE LA APLICACIÓN
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    initApp();

    // Mostrar estado de conexión (Visual)
    const status = document.getElementById('connection-status');
    if (status) {
        status.textContent = '🟢 Conectado a Python';
        status.classList.add('text-green-400');
    }
    
    // Configurar Logout
    const btnLogout = document.getElementById('logout-btn');
    if (btnLogout) {
        btnLogout.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.removeItem('capsula_token'); // Borramos credencial
            window.location.href = 'login.html'; // Adiós
        });
    }
});

function initApp() {
    loadFamilyInfo(); // Cargar miembros y código
    loadMemories();   // Cargar las cartas/recuerdos
    setupEventListeners(); // Configurar botones (Temas, Modal, etc.)
    loadSavedPreferences(); // Aplicar Tema y modo oscuro guardado
}

// ==========================================
// 👨‍👩‍👧 CARGAR FAMILIA Y CÓDIGO
// ==========================================
async function loadFamilyInfo() {
    try {
        const res = await fetch(`${API_URL}/capsule-info`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!res.ok) return; 
        
        const data = await res.json();

        // 1. Mostrar Código de Invitación
        const codeBtn = document.getElementById('invite-code-display');
        if(codeBtn) {
            codeBtn.innerText = data.invite_code;
            codeBtn.onclick = () => {
                navigator.clipboard.writeText(data.invite_code);
                alert(`Código ${data.invite_code} copiado. ¡Compártelo!`);
            };
        }

        // 2. Mostrar Círculos con Iniciales de Miembros
        const list = document.getElementById('family-list');
        if(list) {
            list.innerHTML = data.members.map(name => {
                const initial = name.charAt(0).toUpperCase();
                return `
                <div class="inline-flex items-center justify-center w-8 h-8 text-xs font-bold text-white bg-gradient-to-br from-pink-400 to-purple-500 border-2 border-white rounded-full shadow-sm cursor-help" title="${name}">
                    ${initial}
                </div>`;
            }).join('');
        }

    } catch (e) {
        console.error("Error cargando familia:", e);
    }
}

// ==========================================
// 📥 CARGAR RECUERDOS (GET)
// ==========================================
async function loadMemories() {
    const grid = document.getElementById('memories-grid');
    
    try {
        const response = await fetch(`${API_URL}/memories`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 401) {
            alert("Tu sesión expiró");
            window.location.href = 'login.html';
            return;
        }

        const memories = await response.json();
        
        grid.innerHTML = ''; // Limpiar grid

        if (memories.length === 0) {
            grid.innerHTML = `<div class="col-span-full text-center py-20 opacity-60"><p class="text-6xl mb-4 animate-bounce">💌</p><p class="handwritten text-3xl text-gray-400">La caja está vacía... ¡Sube el primer recuerdo!</p></div>`;
            return;
        }

        memories.forEach(mem => {
            grid.appendChild(createCard(mem));
        });

    } catch (error) {
        console.error("Error cargando memories:", error);
        grid.innerHTML = `<div class="text-red-400 text-center">No se pudo conectar con el servidor ☠️</div>`;
    }
}

// ==========================================
// 🎨 DIBUJAR UNA CARTA (UI)
// ==========================================
function createCard(data) {
    const icons = { 'carta': '💌', 'foto': '📸', 'video': '🎥', 'audio': '🎵', 'archivo': '📂' };
    const icon = icons[data.file_type] || '✨';
    
    const div = document.createElement('div');
    const isLocked = (data.file_url === ""); 

    div.className = `card relative group p-6 flex flex-col justify-between min-h-[250px] border-white hover:shadow-xl transition ${isLocked ? 'bg-gray-50' : ''}`;

    // Botón de borrar
    const actionsHtml = `
        <div class="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity z-20">
            <button class="bg-white p-2 rounded-full shadow-sm text-gray-300 hover:text-red-500 hover:bg-red-50 transition-colors" onclick="borrarRecuerdo(${data.id})">
                <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            </button>
        </div>`;

    let mediaPreview = '';

    if (isLocked) {
        mediaPreview = `
            <div class="flex flex-col items-center justify-center text-center h-full pt-4">
                <div class="bg-gray-200 p-4 rounded-full mb-3">
                    <span class="text-3xl">🔒</span>
                </div>
                <p class="text-sm font-bold text-gray-400">Recuerdo del Futuro</p>
                <p class="text-xs text-gray-300 mt-1">Se abrirá más adelante...</p>
            </div>
        `;
    } else {
        const url = data.file_url;
        if (url) {
            if (data.file_type === 'foto') {
                mediaPreview = `<div class="h-48 w-full bg-gray-100 rounded-xl mb-4 overflow-hidden bg-contain bg-center bg-no-repeat shadow-inner bg-white cursor-pointer" onclick="window.open('${url}')" style="background-image: url('${url}');"></div>`;
            } else if (data.file_type === 'video') {
                mediaPreview = `<a href="${url}" target="_blank" class="block bg-gray-900 text-white hover:bg-gray-800 transition p-4 rounded-xl mb-4 flex items-center justify-center gap-2 shadow-md"><span class="text-2xl">🎥</span><span class="font-bold text-sm">Ver Video</span></a>`;
            } else {
                mediaPreview = `<a href="${url}" target="_blank" class="block bg-blue-50 hover:bg-blue-100 transition p-4 rounded-xl mb-4 flex items-center justify-center gap-3 border border-blue-100"><div class="text-2xl">📎</div><div class="text-sm font-bold text-blue-800">Ver Archivo</div></a>`;
            }
        }
    }

    div.innerHTML = `
        ${actionsHtml}
        <div>
            <div class="flex justify-between items-start mb-4">
                <span class="text-3xl filter drop-shadow-sm">${icon}</span>
                <span class="text-[10px] font-bold text-gray-300 bg-gray-50 px-2 py-1 rounded-md uppercase tracking-wide">${data.file_type}</span>
            </div>
            ${mediaPreview}
            <h3 class="font-bold text-gray-800 text-xl leading-tight mb-2 font-hand font-body">${data.title}</h3>
            <p class="text-sm text-gray-600 font-light leading-relaxed whitespace-pre-line">${data.description || ''}</p>
        </div>
    `;
    return div;
}

// ==========================================
// 💾 GUARDAR NUEVO RECUERDO (POST)
// ==========================================
async function handleSave(e) {
    e.preventDefault();
    const btn = document.querySelector('button[type="submit"]');
    const btnText = document.getElementById('btn-text');
    const progressBar = document.getElementById('upload-progress');
    const originalText = "Guardar en la Cápsula 💝";

    btn.disabled = true;
    btnText.innerText = 'Subiendo...';
    if(progressBar) progressBar.style.width = '30%';

    try {
        const title = document.getElementById('inp-title').value;
        const type = document.getElementById('inp-type').value;
        const content = document.getElementById('inp-content').value;
        const dateVal = document.getElementById('inp-date').value;
        const fileInput = document.getElementById('inp-file');
        const file = fileInput ? fileInput.files[0] : null;

        let serverFilename = null;

        // SUBIR ARCHIVO A BACKBLAZE
        if (file) {
            btnText.innerText = 'Enviando a la nube segura...';
            const formData = new FormData();
            formData.append('file', file);

            const uploadRes = await fetch(`${API_URL}/upload`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });

            if (!uploadRes.ok) throw new Error("Error al subir archivo");
            const uploadData = await uploadRes.json();
            serverFilename = uploadData.filename;
            if(progressBar) progressBar.style.width = '70%';
        }

        // GUARDAR INFO EN DB
        btnText.innerText = 'Guardando historia...';
        
        const memoryData = {
            title: title,
            content: content,
            type: type,
            unlock_date: dateVal ? new Date(dateVal).toISOString() : null,
            file_filename: serverFilename 
        };

        const saveRes = await fetch(`${API_URL}/memories`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(memoryData)
        });

        if (!saveRes.ok) throw new Error("Error guardando los datos");

        if(progressBar) progressBar.style.width = '100%';

        // LIMPIAR Y RECARGAR
        setTimeout(() => {
            document.getElementById('memory-form').reset();
            toggleModal(false);
            loadMemories();
            
            const labelText = document.getElementById('file-label-text');
            if(labelText) {
                labelText.innerHTML = 'Soporta: JPG, PNG, MP4...';
                labelText.classList.remove('text-green-500');
            }
            const fileArea = document.querySelector('.input-file-area');
            if(fileArea) fileArea.classList.remove('border-green-400', 'bg-green-50');

            btnText.innerText = originalText;
            btn.disabled = false;
            if(progressBar) progressBar.style.width = '0';
        }, 500);

    } catch (error) {
        console.error(error);
        alert(`❌ Error: ${error.message}`);
        btn.disabled = false;
        btnText.innerText = originalText;
        if(progressBar) progressBar.style.width = '0';
    }
}

// ==========================================
// 🗑️ BORRAR RECUERDO
// ==========================================
window.borrarRecuerdo = async (id) => {
    if (!confirm("¿Seguro que quieres borrar este recuerdo?")) return;

    try {
        const res = await fetch(`${API_URL}/memories/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (res.ok) {
            loadMemories();
        } else {
            alert("No se pudo borrar");
        }
    } catch (e) {
        console.error(e);
        alert("Error de conexión");
    }
};

// ==========================================
// 🛠️ UTILIDADES Y EVENTOS (UI, Temas, Modals)
// ==========================================
function toggleModal(show) { 
    const c = document.getElementById('modal-container'); 
    if (show) { 
        document.getElementById('inp-date').value = ''; 
        c.classList.remove('hidden'); 
    } else { 
        c.classList.add('hidden'); 
    } 
}

function setupEventListeners() {
    // 1. FAB Button (Abrir modal)
    const fab = document.getElementById('fab-add');
    if(fab) fab.addEventListener('click', () => toggleModal(true));
    
    // 2. Cerrar Modal
    const closeM = document.getElementById('close-modal');
    if(closeM) closeM.addEventListener('click', () => toggleModal(false));
    
    const overlay = document.getElementById('modal-overlay');
    if(overlay) overlay.addEventListener('click', () => toggleModal(false));
    
    // 3. Formulario Submit
    const form = document.getElementById('memory-form');
    if(form) form.addEventListener('submit', handleSave);

    // 4. Visualización de archivo seleccionado
    const fileInput = document.getElementById('inp-file');
    const fileLabelText = document.getElementById('file-label-text');
    const fileArea = document.querySelector('.input-file-area');

    if (fileInput && fileLabelText) {
        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                const file = e.target.files[0];
                fileLabelText.innerHTML = `✅ <strong>${file.name}</strong> listo.`;
                fileLabelText.classList.add('text-green-500');
                if(fileArea) fileArea.classList.add('border-green-400', 'bg-green-50');
            }
        });
    }

    // 5. BOTONES DE TEMA Y MODO OSCURO (CORREGIDO) 🌙🎨
    const dmBtn = document.getElementById('dark-mode-btn');
    if(dmBtn) {
        dmBtn.addEventListener('click', () => window.toggleDarkMode());
    }

    const themeBtn = document.getElementById('theme-btn');
    const themeMenu = document.getElementById('theme-menu');
    if (themeBtn && themeMenu) {
        themeBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Evita que se cierre al instante
            themeMenu.classList.toggle('hidden');
        });
        // Cerrar al hacer clic fuera
        document.addEventListener('click', (e) => {
            if (!themeMenu.contains(e.target) && e.target !== themeBtn) {
                themeMenu.classList.add('hidden');
            }
        });
    }
}

// --- FUNCIONES GLOBALES DE TEMA ---

window.changeTheme = (themeName) => { 
    document.body.className = `pb-20 transition-colors duration-500 theme-${themeName}`; 
    if(localStorage.getItem('capsula_dark') === 'true') document.body.classList.add('dark'); 
    localStorage.setItem('capsula_theme', themeName); 
    
    // Cerrar menú si existe
    const menu = document.getElementById('theme-menu');
    if(menu) menu.classList.add('hidden');
};

window.toggleDarkMode = () => { 
    document.body.classList.toggle('dark'); 
    const isDark = document.body.classList.contains('dark'); 
    localStorage.setItem('capsula_dark', isDark); 
    
    const btn = document.getElementById('dark-mode-btn');
    if(btn) btn.innerText = isDark ? '☀️' : '🌙'; 
};

function loadSavedPreferences() { 
    const savedTheme = localStorage.getItem('capsula_theme'); 
    const savedDark = localStorage.getItem('capsula_dark') === 'true'; 
    
    if (savedTheme) document.body.className = `pb-20 transition-colors duration-500 theme-${savedTheme}`; 
    if (savedDark) { 
        document.body.classList.add('dark'); 
        const btn = document.getElementById('dark-mode-btn');
        if(btn) btn.innerText = '☀️'; 
    } 
}

// ---------------------------------------------------------
// LÓGICA DE "VISTO" (Usando LocalStorage)
// ---------------------------------------------------------
function isMemorySeen(id) {
    const seenList = JSON.parse(localStorage.getItem('capsula_seen_ids') || '[]');
    return seenList.includes(id);
}

function markAsSeen(id, event) {
    // Evita que se abra la carta al hacer click en el ojo
    if(event) event.stopPropagation();

    const seenList = JSON.parse(localStorage.getItem('capsula_seen_ids') || '[]');
    if (!seenList.includes(id)) {
        seenList.push(id);
        localStorage.setItem('capsula_seen_ids', JSON.stringify(seenList));
        
        // Efecto visual inmediato
        const badge = document.getElementById(`badge-${id}`);
        const eyeBtn = document.getElementById(`eye-${id}`);
        
        if(badge) badge.style.display = 'none'; // Ocultar etiqueta NUEVO
        if(eyeBtn) eyeBtn.style.display = 'none'; // Ocultar ojo (ya lo vio)
        
        // Opcional: Sonido de confirmación o vibración
        if(navigator.vibrate) navigator.vibrate(50);
    }
}

// ---------------------------------------------------------
// RENDERIZADO DE MEMORIAS (Actualizado)
// ---------------------------------------------------------
function renderMemories(memories) {
    const grid = document.getElementById('memories-grid');
    grid.innerHTML = '';

    if (memories.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full text-center py-20 animate-pulse">
                <div class="text-6xl mb-4">📭</div>
                <p class="text-gray-400 text-xl font-light">Aún no hay recuerdos aquí.</p>
                <p class="text-primary mt-4 font-bold cursor-pointer" onclick="document.getElementById('fab-add').click()">¡Crea el primero!</p>
            </div>
        `;
        return;
    }

    memories.forEach((mem, index) => {
        const isLocked = new Date(mem.unlock_date) > new Date();
        const hasBeenSeen = isMemorySeen(mem.id);
        const icon = getIcon(mem.type);

        // 1. ETIQUETA NUEVO (Solo si no está bloqueada y no ha sido vista)
        // (Si está bloqueada, técnicamente es "nueva" pero no se puede ver aún, así que mejor no mostrar 'Nuevo' hasta que se desbloquee)
        const badgeHTML = (!isLocked && !hasBeenSeen) 
            ? `<div id="badge-${mem.id}" class="badge-new">¡NUEVO!</div>` 
            : '';

        // 2. BOTONES DE ACCIÓN (Ojo y Basura)
        // El ojo solo aparece si NO se ha visto. La basura siempre aparece.
        const eyeButtonHTML = (!isLocked && !hasBeenSeen)
            ? `<button id="eye-${mem.id}" class="action-btn btn-see" onclick="markAsSeen('${mem.id}', event)" title="Marcar como visto">
                 👁️
               </button>`
            : '';

        const actionButtonsHTML = `
            <div class="absolute top-3 right-3 flex gap-2 z-30">
                ${eyeButtonHTML}
                <button class="action-btn btn-delete" onclick="deleteMemory('${mem.id}', event)" title="Borrar recuerdo">
                    🗑️
                </button>
            </div>
        `;

        // 3. OVERLAY DE CANDADO
        const lockOverlay = isLocked ? `
            <div class="absolute inset-0 bg-gray-900/80 backdrop-blur-sm flex flex-col items-center justify-center text-white rounded-[1.5rem] z-20 transition-opacity hover:bg-gray-900/90 border-2 border-dashed border-gray-600">
                <div class="text-5xl mb-3 animate-bounce">🔒</div>
                <p class="font-bold text-xs uppercase tracking-widest opacity-80">Se abre el:</p>
                <p class="font-hand text-2xl text-pink-300">${formatDate(mem.unlock_date)}</p>
            </div>
        ` : '';

        // 4. PREVIEW (Imagen o Ícono)
        let previewHTML = `<div class="h-56 bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-600 rounded-2xl flex items-center justify-center text-6xl shadow-inner">${icon}</div>`;
        
        if (mem.file_url && (mem.type === 'foto' || mem.type === 'video')) {
            const playIcon = mem.type === 'video' ? '<div class="absolute inset-0 flex items-center justify-center z-10"><div class="bg-white/20 backdrop-blur-md rounded-full p-3 border border-white/50"><svg class="w-8 h-8 text-white fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></div></div>' : '';
            const imageUrl = mem.thumbnail_url || mem.file_url;
            previewHTML = `
                <div class="h-56 relative rounded-2xl overflow-hidden group-hover:shadow-md transition-all">
                     <div class="absolute inset-0 bg-black/20 group-hover:bg-black/0 transition-colors z-0"></div>
                     <img src="${imageUrl}" loading="lazy" alt="${mem.title}" class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110">
                     ${playIcon}
                </div>`;
        }

        // 5. ARMADO DE LA TARJETA
        const html = `
            <div class="card relative group cursor-pointer hover:-translate-y-2 transition-transform duration-300 fade-in select-none" style="animation-delay: ${index * 0.1}s" onclick="openMemory('${mem.id}', ${isLocked})">
                ${badgeHTML}
                ${lockOverlay}
                ${actionButtonsHTML}
                
                <div class="p-2 pb-0 relative">
                    <div class="absolute top-4 left-4 bg-white/90 dark:bg-gray-800/90 backdrop-blur-md rounded-xl p-2 shadow-sm z-10 text-xl border border-white/50">
                        ${icon}
                    </div>
                    ${previewHTML}
                </div>
                
                <div class="p-5">
                    <h3 class="font-bold text-xl mb-1 text-gray-800 dark:text-white line-clamp-1 title-glow">${mem.title}</h3>
                    <div class="flex justify-between items-center text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mt-2">
                        <span class="bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded-md">${formatDate(mem.unlock_date)}</span>
                        <span class="opacity-70 capitalize flex items-center gap-1">
                            ${mem.type}
                        </span>
                    </div>
                </div>
            </div>
        `;
        grid.innerHTML += html;
    });
}