// ==========================================
// 🚀 CONFIGURACIÓN GLOBAL
// ==========================================
const API_URL = 'https://yareni-capsulas.onrender.com'; 

const token = localStorage.getItem('capsula_token');
if (!token) window.location.href = 'login.html';

const getAuthHeaders = () => ({
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
});

// ==========================================
// 🧠 INICIO DE LA APLICACIÓN
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    initApp();

    const status = document.getElementById('connection-status');
    if (status) {
        status.textContent = '🟢 Conectado a Python';
        status.classList.add('text-green-400');
    }
    
    const btnLogout = document.getElementById('logout-btn');
    if (btnLogout) {
        btnLogout.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.removeItem('capsula_token');
            window.location.href = 'login.html';
        });
    }
});

function initApp() {
    loadFamilyInfo(); 
    loadMemories();   
    setupEventListeners(); 
    loadSavedPreferences(); 
}

// ==========================================
// 👁️ LÓGICA DE "VISTO" (MEMORIA)
// ==========================================
function isMemorySeen(id) {
    // Convertimos a String para asegurar comparación exacta
    const seenList = JSON.parse(localStorage.getItem('capsula_seen_ids') || '[]');
    return seenList.map(String).includes(String(id));
}

window.toggleSeen = function(id, event) {
    if(event) event.stopPropagation();

    const eyeBtn = document.getElementById(`eye-${id}`);
    const badge = document.getElementById(`badge-${id}`);

    // FUERZA BRUTA VISUAL (Al hacer click)
    if (eyeBtn) {
        eyeBtn.classList.remove('text-white');
        eyeBtn.style.cssText = 'color: #4ade80 !important; background-color: rgba(255, 255, 255, 0.2); border-color: #4ade80;';
    }

    if(badge) badge.style.display = 'none';

    // Guardar en memoria
    const seenList = JSON.parse(localStorage.getItem('capsula_seen_ids') || '[]');
    // Guardamos siempre como string para evitar líos
    const strId = String(id);
    
    if (!seenList.includes(strId)) {
        seenList.push(strId);
        localStorage.setItem('capsula_seen_ids', JSON.stringify(seenList));
        if(navigator.vibrate) navigator.vibrate(50);
    }
};

// ==========================================
// 👨‍👩‍👧 CARGAR FAMILIA
// ==========================================
async function loadFamilyInfo() {
    try {
        const res = await fetch(`${API_URL}/capsule-info`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) return; 
        const data = await res.json();

        const codeBtn = document.getElementById('invite-code-display');
        if(codeBtn) {
            codeBtn.innerText = data.invite_code;
            codeBtn.onclick = () => {
                navigator.clipboard.writeText(data.invite_code);
                alert(`Código ${data.invite_code} copiado.`);
            };
        }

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
    } catch (e) { console.error(e); }
}

// ==========================================
// 📥 CARGAR RECUERDOS
// ==========================================
async function loadMemories() {
    try {
        const response = await fetch(`${API_URL}/memories`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 401) {
            localStorage.removeItem('capsula_token');
            window.location.href = 'login.html';
            return;
        }

        const data = await response.json();
        const memories = (data && data.memories) ? data.memories : (Array.isArray(data) ? data : []);

        renderMemories(memories);

    } catch (error) {
        console.error("Error cargando memories:", error);
        const grid = document.getElementById('memories-grid');
        if(grid) grid.innerHTML = `<div class="text-red-400 text-center">No se pudo conectar con el servidor ☠️</div>`;
    }
}

// ==========================================
// 🎨 RENDERIZADO (CORREGIDO: OJO Y FECHA)
// ==========================================
function renderMemories(memories) {
    const grid = document.getElementById('memories-grid');
    grid.innerHTML = ''; 

    if (memories.length === 0) {
        grid.innerHTML = `<div class="col-span-full text-center py-20 opacity-60"><p class="text-6xl mb-4 animate-bounce">💌</p><p class="handwritten text-3xl text-gray-400">La caja está vacía... ¡Sube el primer recuerdo!</p></div>`;
        return;
    }

    const icons = { 'carta': '💌', 'foto': '📸', 'video': '🎥', 'audio': '🎵', 'archivo': '📂', 'canción': '🎧', 'enlace': '🔗' };

    memories.forEach((mem, index) => {
        // LÓGICA DE CANDADO
        const isLocked = (mem.file_url === "" || mem.file_url === null);
        const icon = icons[mem.file_type] || '✨';
        const hasBeenSeen = isMemorySeen(mem.id);

        // --- 1. ETIQUETA NUEVO ---
        const badgeHTML = (!isLocked && !hasBeenSeen) 
            ? `<div id="badge-${mem.id}" class="badge-new">¡NUEVO!</div>` 
            : '';

        // --- 2. BOTONES DE ACCIÓN (SOLUCIÓN DEFINITIVA AL OJO BLANCO) ---
        // Aquí inyectamos el estilo DIRECTAMENTE en el HTML si ya fue visto.
        // Esto sobrevive al F5 porque el HTML nace verde.
        const forcedGreenStyle = 'color: #4ade80 !important; background-color: rgba(255, 255, 255, 0.2); border-color: #4ade80;';
        
        // Si ya fue visto, le ponemos el estilo forzado. Si no, clases normales.
        const eyeStyleAttr = hasBeenSeen ? `style="${forcedGreenStyle}"` : '';
        const eyeClasses = hasBeenSeen ? 'action-btn' : 'action-btn text-white hover:bg-white/20';

        const eyeButtonHTML = (!isLocked)
            ? `<button id="eye-${mem.id}" class="${eyeClasses}" ${eyeStyleAttr} onclick="toggleSeen('${mem.id}', event)" title="Marcar como visto">
                   👁️
               </button>`
            : '';

        const actionButtonsHTML = `
            <div class="absolute top-3 right-3 flex gap-2 z-30 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                ${eyeButtonHTML}
                <button class="action-btn btn-delete text-white hover:bg-red-500/80" onclick="borrarRecuerdo('${mem.id}', event)" title="Borrar recuerdo">
                    🗑️
                </button>
            </div>
        `;

        // --- 3. OVERLAY DE CANDADO (CORRECCIÓN FECHA ???) ---
        // Si hay fecha, la formateamos. Si no, ponemos un texto por defecto.
        const dateText = mem.unlock_date ? formatDate(mem.unlock_date) : 'Próximamente...';
        
        const lockOverlay = isLocked ? `
            <div class="absolute inset-0 bg-gray-900/80 backdrop-blur-sm flex flex-col items-center justify-center text-white rounded-[1.5rem] z-20 border-2 border-dashed border-gray-600">
                <div class="text-5xl mb-3 animate-bounce">🔒</div>
                <p class="font-bold text-xs uppercase tracking-widest opacity-80">Se abre el:</p>
                <p class="font-hand text-2xl text-pink-300 text-center px-4">${dateText}</p>
            </div>
        ` : '';

        // --- 4. PREVIEW ---
        let previewHTML = '';

        if (mem.type === 'enlace') {
            const isSpotify = mem.file_url && mem.file_url.includes('spotify');
            const linkIcon = isSpotify ? '🎧' : '🔗';
            const linkColor = isSpotify ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400' : 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400';
            const linkText = isSpotify ? 'Spotify' : 'Abrir Link';
            
            previewHTML = `
                <div class="h-48 w-full ${linkColor} rounded-xl mb-4 flex flex-col items-center justify-center shadow-inner cursor-pointer hover:opacity-80 transition border border-white/20" onclick="window.open('${mem.file_url}', '_blank')">
                    <span class="text-5xl mb-2 drop-shadow-sm">${linkIcon}</span>
                    <span class="text-xs font-bold uppercase tracking-widest opacity-80">${linkText}</span>
                </div>
            `;
        } 
        else if (mem.file_url && !isLocked) {
             if (mem.file_type === 'foto') {
                 previewHTML = `<div class="h-48 w-full bg-gray-100 rounded-xl mb-4 overflow-hidden bg-cover bg-center shadow-inner cursor-pointer" style="background-image: url('${mem.file_url}');"></div>`;
             } else if (mem.file_type === 'video') {
                 previewHTML = `<div class="h-48 w-full bg-gray-900 rounded-xl mb-4 flex items-center justify-center shadow-inner"><span class="text-4xl">🎥</span></div>`;
             } else {
                 previewHTML = `<div class="h-48 w-full bg-blue-50 rounded-xl mb-4 flex items-center justify-center shadow-inner border border-blue-100"><span class="text-4xl">📎</span></div>`;
             }
        } else {
             previewHTML = `<div class="h-48 w-full bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-600 rounded-xl mb-4 flex items-center justify-center text-6xl shadow-inner">${icon}</div>`;
        }

        // --- 5. HTML FINAL ---
        const html = `
            <div class="card relative group cursor-pointer hover:-translate-y-2 transition-transform duration-300 fade-in select-none p-6 border-white hover:shadow-xl bg-white dark:bg-gray-800 rounded-3xl" style="animation-delay: ${index * 0.1}s" onclick="openMemory('${mem.id}', '${mem.file_url}', '${mem.file_type}', ${isLocked})">
                ${badgeHTML}
                ${lockOverlay}
                ${actionButtonsHTML}
                
                <div>
                    <div class="flex justify-between items-start mb-4">
                        <span class="text-3xl filter drop-shadow-sm">${icon}</span>
                        <span class="text-[10px] font-bold text-gray-300 bg-gray-50 dark:bg-gray-700 px-2 py-1 rounded-md uppercase tracking-wide">${mem.file_type}</span>
                    </div>
                    ${previewHTML}
                    
                    <h3 class="font-bold text-gray-800 dark:text-white text-xl leading-tight mb-2 font-hand font-body title-glow">${mem.title}</h3>
                    
                    <p class="text-sm text-gray-600 dark:text-gray-400 font-light leading-relaxed line-clamp-2">${mem.description || ''}</p>
                </div>
            </div>
        `;
        grid.innerHTML += html;
    });
}

// ==========================================
// 🛠️ UTILIDADES Y FECHAS
// ==========================================
window.openMemory = function(id, url, type, isLocked) {
    if(isLocked) {
        alert("🔒 ¡Shhh! Es un secreto para el futuro.");
        return;
    }
    if(url) window.open(url, '_blank');
};

function formatDate(dateString) {
    if(!dateString) return 'Fecha desconocida';
    try {
        const date = new Date(dateString);
        // Si la fecha no es válida, devolvemos el string original o error
        if(isNaN(date.getTime())) return dateString; 

        const options = { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute:'2-digit' };
        // Primera letra mayúscula
        const str = date.toLocaleDateString('es-ES', options);
        return str.charAt(0).toUpperCase() + str.slice(1);
    } catch (e) {
        return 'Próximamente';
    }
}

// ==========================================
// 💾 GUARDAR
// ==========================================
async function handleSave(e) {
    e.preventDefault();
    const btn = document.querySelector('button[type="submit"]');
    const btnText = document.getElementById('btn-text');
    const progressBar = document.getElementById('upload-progress');

    btn.disabled = true;
    btnText.innerText = 'Subiendo...';
    if(progressBar) progressBar.style.width = '30%';

    try {
        const title = document.getElementById('inp-title').value;
        const type = document.getElementById('inp-type').value;
        const content = document.getElementById('inp-content').value;
        const dateVal = document.getElementById('inp-date').value;
        const fileInput = document.getElementById('inp-file');
        const linkInput = document.getElementById('inp-link'); 
        
        const file = fileInput ? fileInput.files[0] : null;
        const linkVal = linkInput ? linkInput.value.trim() : '';

        // VALIDACIÓN DE FECHA
        // Si no hay fecha seleccionada, la ponemos en null para evitar "???"
        const finalUnlockDate = dateVal ? new Date(dateVal).toISOString() : null;

        let serverFilename = null;

        if (file && type !== 'enlace') {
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
        else if (type === 'enlace') {
             serverFilename = linkVal || content;
        }

        btnText.innerText = 'Guardando historia...';
        
        const memoryData = {
            title: title,
            content: content,
            type: type,
            unlock_date: finalUnlockDate, // Usamos la fecha validada
            file_filename: serverFilename 
        };

        const saveRes = await fetch(`${API_URL}/memories`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(memoryData)
        });

        if (!saveRes.ok) throw new Error("Error guardando los datos");

        if(progressBar) progressBar.style.width = '100%';

        setTimeout(() => {
            document.getElementById('memory-form').reset();
            toggleModal(false);
            loadMemories();
            
            // Reset UI
            const labelText = document.getElementById('file-label-text');
            if(labelText) {
                labelText.innerHTML = 'Soporta: JPG, PNG, MP4...';
                labelText.classList.remove('text-green-500');
            }
            const fileArea = document.querySelector('.input-file-area');
            if(fileArea) fileArea.classList.remove('border-green-400', 'bg-green-50');

            btn.disabled = false;
            btnText.innerText = "Guardar en la Cápsula 💝";
            if(progressBar) progressBar.style.width = '0';
        }, 500);

    } catch (error) {
        console.error(error);
        alert(`❌ Error: ${error.message}`);
        btn.disabled = false;
        btnText.innerText = "Guardar en la Cápsula 💝";
        if(progressBar) progressBar.style.width = '0';
    }
}

// ==========================================
// 🗑️ BORRAR 
// ==========================================
window.borrarRecuerdo = async (id, event) => {
    if(event) event.stopPropagation();
    if (!confirm("¿Seguro que quieres borrar este recuerdo?")) return;

    try {
        const res = await fetch(`${API_URL}/memories/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) loadMemories();
        else alert("No se pudo borrar");
    } catch (e) {
        console.error(e);
        alert("Error de conexión");
    }
};

// ==========================================
// 🛠️ UTILIDADES UI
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
    const fab = document.getElementById('fab-add');
    if(fab) fab.addEventListener('click', () => toggleModal(true));
    
    const closeM = document.getElementById('close-modal');
    if(closeM) closeM.addEventListener('click', () => toggleModal(false));
    
    const overlay = document.getElementById('modal-overlay');
    if(overlay) overlay.addEventListener('click', () => toggleModal(false));
    
    const form = document.getElementById('memory-form');
    if(form) form.addEventListener('submit', handleSave);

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

    const dmBtn = document.getElementById('dark-mode-btn');
    if(dmBtn) dmBtn.addEventListener('click', () => window.toggleDarkMode());

    const themeBtn = document.getElementById('theme-btn');
    const themeMenu = document.getElementById('theme-menu');
    if (themeBtn && themeMenu) {
        themeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            themeMenu.classList.toggle('hidden');
        });
        document.addEventListener('click', (e) => {
            if (!themeMenu.contains(e.target) && e.target !== themeBtn) {
                themeMenu.classList.add('hidden');
            }
        });
    }
}

window.changeTheme = (themeName) => { 
    document.body.className = `pb-20 transition-colors duration-500 theme-${themeName}`; 
    if(localStorage.getItem('capsula_dark') === 'true') document.body.classList.add('dark'); 
    localStorage.setItem('capsula_theme', themeName); 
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