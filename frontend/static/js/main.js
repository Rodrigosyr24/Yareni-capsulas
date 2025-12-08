// =========================================================
// 1. CONFIGURACIÓN Y VARIABLES
// =========================================================
const API_URL = 'https://yareni-capsulas.onrender.com';

// Verificar sesión
const token = localStorage.getItem('capsula_token');
if (!token) window.location.href = 'login.html';

// Variables globales para caché de datos
let globalMemories = [];

console.log("🚀 Main.js cargado v=FULL_RESTORED");

// =========================================================
// 2. SISTEMA DE TEMAS (RECUPERADO 🎨)
// =========================================================
// Aplicar tema guardado al iniciar
const savedTheme = localStorage.getItem('capsula_theme');
if (savedTheme) document.body.classList.add(`theme-${savedTheme}`);

window.changeTheme = function(themeName) {
    // 1. Limpiar temas anteriores
    const classes = document.body.className.split(" ");
    const newClasses = classes.filter(c => !c.startsWith("theme-"));
    document.body.className = newClasses.join(" ");
    
    // 2. Aplicar nuevo
    document.body.classList.add(`theme-${themeName}`);
    
    // 3. Guardar y cerrar menú
    localStorage.setItem('capsula_theme', themeName);
    document.getElementById('theme-menu').classList.add('hidden');
    
    // 4. Feedback visual (opcional)
    // alert(`Tema ${themeName} aplicado 🎨`);
};

// Toggle del menú de temas
document.addEventListener('DOMContentLoaded', () => {
    const themeBtn = document.getElementById('theme-btn');
    const themeMenu = document.getElementById('theme-menu');
    
    if(themeBtn && themeMenu) {
        themeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            themeMenu.classList.toggle('hidden');
        });

        // Cerrar al hacer clic fuera
        document.addEventListener('click', (e) => {
            if (!themeMenu.contains(e.target) && e.target !== themeBtn) {
                themeMenu.classList.add('hidden');
            }
        });
    }
});

// =========================================================
// 3. LÓGICA DE "VISTO" (OJO VERDE 👁️)
// =========================================================
function isMemorySeen(id) {
    const seenList = JSON.parse(localStorage.getItem('capsula_seen_ids') || '[]');
    return seenList.includes(id);
}

window.toggleSeen = function(id, event) {
    if(event) event.stopPropagation();

    const seenList = JSON.parse(localStorage.getItem('capsula_seen_ids') || '[]');
    
    // Si NO estaba visto, lo marcamos
    if (!seenList.includes(id)) {
        seenList.push(id);
        localStorage.setItem('capsula_seen_ids', JSON.stringify(seenList));

        // Actualización visual inmediata
        const badge = document.getElementById(`badge-${id}`);
        if(badge) badge.style.display = 'none';

        const eyeBtn = document.getElementById(`eye-${id}`);
        if(eyeBtn) {
            eyeBtn.classList.remove('text-white', 'hover:bg-white/40');
            eyeBtn.classList.add('text-green-400', 'bg-white/20');
        }
        if(navigator.vibrate) navigator.vibrate(50);
    }
};

window.deleteMemory = async function(id, event) {
    if(event) event.stopPropagation();
    if(!confirm("¿Seguro que quieres borrar este recuerdo? No se puede deshacer.")) return;

    try {
        const res = await fetch(`${API_URL}/memories/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if(res.ok) {
            loadMemories(); // Recargar
        } else {
            alert("Error al borrar");
        }
    } catch(e) { console.error(e); }
};

// =========================================================
// 4. RENDERIZADO (CORE)
// =========================================================
function getIcon(type) {
    switch(type) {
        case 'carta': return '💌';
        case 'foto': return '📸';
        case 'video': return '🎥';
        case 'audio': return '🎧';
        case 'archivo': return '📁';
        default: return '✨';
    }
}

function formatDate(dateString) {
    const options = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute:'2-digit' };
    return new Date(dateString).toLocaleDateString('es-ES', options);
}

function renderMemories(memories) {
    globalMemories = memories; // Guardamos para usar al abrir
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

        // Badge NUEVO
        const badgeHTML = (!isLocked && !hasBeenSeen) 
            ? `<div id="badge-${mem.id}" class="badge-new">¡NUEVO!</div>` 
            : '';

        // Botón Ojo (Verde si visto, Blanco si no)
        const eyeColorClass = hasBeenSeen ? 'text-green-400 bg-white/10' : 'text-white hover:bg-white/20';
        const eyeButtonHTML = (!isLocked)
            ? `<button id="eye-${mem.id}" class="action-btn ${eyeColorClass}" onclick="toggleSeen('${mem.id}', event)" title="Marcar como visto">
                 👁️
               </button>`
            : '';

        // Botones flotantes (hover)
        const actionButtonsHTML = `
            <div class="absolute top-3 right-3 flex gap-2 z-30 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                ${eyeButtonHTML}
                <button class="action-btn btn-delete text-white hover:bg-red-500/80" onclick="deleteMemory('${mem.id}', event)" title="Borrar recuerdo">
                    🗑️
                </button>
            </div>
        `;

        // Candado
        const lockOverlay = isLocked ? `
            <div class="absolute inset-0 bg-gray-900/80 backdrop-blur-sm flex flex-col items-center justify-center text-white rounded-[1.5rem] z-20 border-2 border-dashed border-gray-600">
                <div class="text-5xl mb-3 animate-bounce">🔒</div>
                <p class="font-bold text-xs uppercase tracking-widest opacity-80">Se abre el:</p>
                <p class="font-hand text-2xl text-pink-300">${formatDate(mem.unlock_date)}</p>
            </div>
        ` : '';

        // Preview
        let previewHTML = `<div class="h-56 bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-600 rounded-2xl flex items-center justify-center text-6xl shadow-inner">${icon}</div>`;
        
        if (mem.file_url && (mem.type === 'foto' || mem.type === 'video')) {
            const playIcon = mem.type === 'video' ? '<div class="absolute inset-0 flex items-center justify-center z-10"><div class="bg-white/20 backdrop-blur-md rounded-full p-3 border border-white/50"><svg class="w-8 h-8 text-white fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></div></div>' : '';
            const imageUrl = mem.thumbnail_url || mem.file_url;
            
            previewHTML = `
                <div class="h-56 relative rounded-2xl overflow-hidden group-hover:shadow-md transition-all">
                     <div class="absolute inset-0 bg-black/10 group-hover:bg-black/0 transition-colors z-0"></div>
                     <img src="${imageUrl}" loading="lazy" alt="${mem.title}" class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110">
                     ${playIcon}
                </div>`;
        }

        // HTML Tarjeta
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

// =========================================================
// 5. VISOR DE RECUERDOS (RECUPERADO 🎥)
// =========================================================
// Esta función abre el recuerdo cuando le das clic a la tarjeta
window.openMemory = function(id, isLocked) {
    if (isLocked) {
        // Efecto "Shake" si está bloqueado
        const cards = document.querySelectorAll('.card');
        cards.forEach(c => {
            if(c.innerHTML.includes(`openMemory('${id}'`)) {
                c.classList.add('animate-shake');
                setTimeout(() => c.classList.remove('animate-shake'), 500);
            }
        });
        return;
    }

    // Buscar los datos en memoria
    const mem = globalMemories.find(m => m.id === id);
    if (!mem) return;

    // Crear modal dinámicamente para ver el contenido
    // Esto evita tener que agregar HTML extra en tu app.html
    showViewModal(mem);
};

// Función auxiliar para construir el visor
function showViewModal(mem) {
    // 1. Crear fondo oscuro
    const overlay = document.createElement('div');
    overlay.className = 'fixed inset-0 z-[60] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 fade-in';
    overlay.onclick = (e) => { if(e.target === overlay) closeViewModal(); };
    overlay.id = 'view-modal-overlay';

    // 2. Determinar contenido según tipo
    let contentHTML = '';
    
    if (mem.type === 'foto' && mem.file_url) {
        contentHTML = `<img src="${mem.file_url}" class="max-w-full max-h-[70vh] rounded-lg shadow-2xl object-contain">`;
    } else if (mem.type === 'video' && mem.file_url) {
        contentHTML = `
            <video controls autoplay class="max-w-full max-h-[70vh] rounded-lg shadow-2xl w-full">
                <source src="${mem.file_url}" type="video/mp4">
                Tu navegador no soporta video.
            </video>`;
    } else if (mem.type === 'audio' && mem.file_url) {
        contentHTML = `
            <div class="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-xl text-center w-full max-w-md">
                <div class="text-6xl mb-4 animate-bounce">🎧</div>
                <h3 class="text-xl font-bold mb-4 dark:text-white">Reproduciendo Audio</h3>
                <audio controls autoplay class="w-full">
                    <source src="${mem.file_url}" type="audio/mpeg">
                </audio>
            </div>`;
    } else if (mem.type === 'archivo' && mem.file_url) {
        contentHTML = `
            <div class="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-xl text-center">
                <div class="text-6xl mb-4">📂</div>
                <h3 class="text-xl font-bold mb-4 dark:text-white">Archivo Adjunto</h3>
                <a href="${mem.file_url}" target="_blank" class="btn-primary text-white px-6 py-3 rounded-xl font-bold inline-block hover:scale-105 transition">
                    Descargar / Ver Archivo
                </a>
            </div>`;
    } else {
        // Carta solo texto
        contentHTML = `<div class="text-8xl">💌</div>`;
    }

    // 3. Estructura del Modal
    const modalHTML = `
        <div class="relative w-full max-w-4xl mx-auto flex flex-col items-center justify-center h-full">
            <button onclick="closeViewModal()" class="absolute top-0 right-0 m-4 text-white/70 hover:text-white text-4xl z-50">&times;</button>
            
            <div class="w-full flex flex-col items-center justify-center mb-6">
                ${contentHTML}
            </div>
            
            <div class="bg-white/10 backdrop-blur-md p-6 rounded-2xl w-full max-w-2xl text-center border border-white/10">
                <h2 class="text-2xl font-bold text-white mb-2 font-hand">${mem.title}</h2>
                <div class="text-gray-200 text-sm max-h-32 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                    ${mem.content || 'Sin descripción...'}
                </div>
                <div class="mt-4 text-xs text-gray-400 font-mono">
                    ${formatDate(mem.created_at)}
                </div>
            </div>
        </div>
    `;

    overlay.innerHTML = modalHTML;
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden'; // Bloquear scroll fondo
}

window.closeViewModal = function() {
    const overlay = document.getElementById('view-modal-overlay');
    if(overlay) {
        overlay.classList.add('opacity-0'); // Animación salida
        setTimeout(() => {
            overlay.remove();
            document.body.style.overflow = 'auto'; // Reactivar scroll
        }, 300);
    }
}


// =========================================================
// 4. CARGA DE DATOS (VERSIÓN BLINDADA ANTI-ERRORES 🛡️)
// =========================================================
async function loadMemories() {
    try {
        const res = await fetch(`${API_URL}/memories`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        // 1. Si el token venció o es inválido -> Mandar al Login
        if (res.status === 401) {
            console.warn("Sesión expirada. Redirigiendo...");
            localStorage.removeItem('capsula_token');
            window.location.href = 'login.html';
            return;
        }

        // 2. Si el servidor dio otro error (ej: 500 o 404)
        if (!res.ok) {
            throw new Error(`Error del servidor: ${res.status}`);
        }

        const data = await res.json();
        
        // 3. 🛡️ AQUÍ ESTÁ EL ARREGLO DEL ERROR "LENGTH":
        // Verificamos si data.memories existe antes de usarlo.
        if (!data || !data.memories) {
            console.error("Formato de datos incorrecto o vacío:", data);
            // Mostramos lista vacía en vez de que explote el código
            renderMemories([]); 
            return;
        }

        // Si todo está bien, guardamos y mostramos
        globalMemories = data.memories; 

        // Datos del usuario (Header)
        if(data.user) {
            const codeDisplay = document.getElementById('invite-code-display');
            if(codeDisplay) codeDisplay.textContent = data.user.invite_code || '----';
            renderFamily(data.family);
        }

        renderMemories(data.memories);
        
        // Estado Verde
        const status = document.getElementById('connection-status');
        if(status) { status.textContent = "🟢 Sistema Listo"; status.className = "mt-4 text-xs font-mono text-green-400"; }

    } catch (error) {
        console.error("Error crítico al cargar memorias:", error);
        
        // Estado Rojo (para que sepas qué pasó)
        const status = document.getElementById('connection-status');
        if(status) { status.textContent = "🔴 Error de conexión"; status.className = "mt-4 text-xs font-mono text-red-400"; }
    }
}
function renderFamily(family) {
    const container = document.getElementById('family-list');
    if(!container || !family) return;
    
    container.innerHTML = '';
    family.forEach(member => {
        const initial = member.name.charAt(0).toUpperCase();
        const html = `
            <div class="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-purple-400 border-2 border-white dark:border-gray-800 flex items-center justify-center text-white font-bold shadow-sm" title="${member.name}">
                ${initial}
            </div>
        `;
        container.innerHTML += html;
    });
}

// INICIALIZACIÓN
document.addEventListener('DOMContentLoaded', () => {
    loadMemories();

    // Dark Mode Toggle
    const btnDark = document.getElementById('dark-mode-btn');
    if(btnDark) {
        btnDark.addEventListener('click', () => {
            document.body.classList.toggle('dark');
            localStorage.setItem('capsula_dark', document.body.classList.contains('dark'));
        });
    }

    // Preferencia Dark
    if(localStorage.getItem('capsula_dark') === 'true') {
        document.body.classList.add('dark');
    }

    // Salir
    const logoutBtn = document.getElementById('logout-btn');
    if(logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            if(confirm("¿Cerrar sesión?")) {
                localStorage.removeItem('capsula_token');
                window.location.href = 'login.html';
            }
        });
    }
    
    // Modal de Subida (Agregar Recuerdo)
    const modal = document.getElementById('modal-container');
    const fab = document.getElementById('fab-add');
    const close = document.getElementById('close-modal');

    if(fab) fab.addEventListener('click', () => modal.classList.remove('hidden'));
    if(close) close.addEventListener('click', () => modal.classList.add('hidden'));

    // Formulario de subida
    const form = document.getElementById('memory-form');
    if(form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const btn = form.querySelector('button[type="submit"]');
            const originalText = document.getElementById('btn-text').textContent;
            const progress = document.getElementById('upload-progress');
            
            btn.disabled = true;
            document.getElementById('btn-text').textContent = "Subiendo...";
            progress.style.width = "50%";

            try {
                const formData = new FormData();
                formData.append('title', document.getElementById('inp-title').value);
                formData.append('type', document.getElementById('inp-type').value);
                formData.append('content', document.getElementById('inp-content').value);
                formData.append('unlock_date', document.getElementById('inp-date').value);
                
                const fileInput = document.getElementById('inp-file');
                if(fileInput.files[0]) {
                    formData.append('file', fileInput.files[0]);
                }

                const res = await fetch(`${API_URL}/memories`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}` },
                    body: formData
                });

                if(!res.ok) throw new Error("Error al subir");

                progress.style.width = "100%";
                setTimeout(() => {
                    modal.classList.add('hidden');
                    form.reset();
                    loadMemories();
                    btn.disabled = false;
                    document.getElementById('btn-text').textContent = originalText;
                    progress.style.width = "0";
                    alert("¡Recuerdo guardado con éxito! 🎉");
                }, 500);

            } catch (error) {
                console.error(error);
                alert("Hubo un error al subir. Intenta de nuevo.");
                btn.disabled = false;
                document.getElementById('btn-text').textContent = originalText;
                progress.style.width = "0";
            }
        });
    }

    // Preview Archivo
    const fileInp = document.getElementById('inp-file');
    if(fileInp) {
        fileInp.addEventListener('change', (e) => {
            const label = document.getElementById('file-label-text');
            if(e.target.files.length > 0) {
                label.textContent = `✅ ${e.target.files[0].name}`;
                label.classList.add('text-green-500', 'font-bold');
            }
        });
    }
});