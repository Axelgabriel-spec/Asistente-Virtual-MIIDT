// =========================================================================
// VARIABLES GLOBALES DEL ASISTENTE VIRTUAL MIIDT
// =========================================================================
const BOT_AVATAR_URL = "miidt/miidt.png";
let currentUser = null;
let modoAuth = 'login';
let tempFotoBase64 = null;
let eventoInstalacionPWA = null;

// =========================================================================
// 0. CONTROLADOR DE INSTALACIÓN PWA (APLICACIÓN MÓVIL INDEPENDIENTE)
// =========================================================================
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    eventoInstalacionPWA = e;

    const btnInstalar = document.getElementById('btnInstalarApp');
    if (btnInstalar) {
        btnInstalar.classList.remove('hidden');
    }
});

async function instalarAppMIIDT() {
    if (!eventoInstalacionPWA) return;

    eventoInstalacionPWA.prompt();
    const { outcome } = await eventoInstalacionPWA.userChoice;

    if (outcome === 'accepted') {
        const btnInstalar = document.getElementById('btnInstalarApp');
        if (btnInstalar) btnInstalar.classList.add('hidden');
    }
    eventoInstalacionPWA = null;
}

window.addEventListener('appinstalled', () => {
    const btnInstalar = document.getElementById('btnInstalarApp');
    if (btnInstalar) btnInstalar.classList.add('hidden');
    eventoInstalacionPWA = null;
});

// =========================================================================
// 1. REGISTRO DEL SERVICE WORKER Y CONTROL DE CONEXIÓN OFFLINE
// =========================================================================
window.addEventListener('load', () => {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js')
            .then(registro => {
                console.log('Service Worker listo en segundo plano:', registro.scope);
            })
            .catch(error => {
                console.error('Error al registrar Service Worker:', error);
            });
    }

    // Detector de conexión en tiempo real
    const alertaConexion = document.getElementById('alerta-conexion');
    function actualizarEstadoRed() {
        if (alertaConexion) {
            alertaConexion.style.display = navigator.onLine ? 'none' : 'block';
        }
    }

    window.addEventListener('offline', actualizarEstadoRed);
    window.addEventListener('online', actualizarEstadoRed);
    actualizarEstadoRed();

    // Comprobar sesión activa del asistente si existe en la página
    const authScreen = document.getElementById('authScreen');
    if (authScreen) {
        const savedUser = localStorage.getItem('miidt_active_user');
        if (savedUser) {
            currentUser = JSON.parse(savedUser);
            if (currentUser.tipo === 'alumno' && currentUser.matricula) {
                const savedProfile = localStorage.getItem(`miidt_profile_${currentUser.matricula}`);
                if (savedProfile) {
                    const fullProfile = JSON.parse(savedProfile);
                    currentUser.foto = fullProfile.foto || currentUser.foto;
                    currentUser.carrera = fullProfile.carrera || currentUser.carrera;
                }
            }
            iniciarChatbotConSesion();
        }
    }
});

// Bloquear enlaces externos cuando no hay conexión a internet
document.addEventListener('click', function(e) {
    const enlace = e.target.closest('a');
    if (enlace && enlace.href && enlace.href.startsWith('http') && !navigator.onLine) {
        e.preventDefault();
        alert('No tienes conexión a internet en este momento. Conéctate a una red para abrir enlaces externos.');
    }
});

// =========================================================================
// 2. LÓGICA DE INTERFAZ PARA TODAS LAS PÁGINAS (CARRUSEL, BUSCADOR, MODALES)
// =========================================================================
document.addEventListener('DOMContentLoaded', function() {

    // --- A. CARRUSEL EN TIRA (CORREGIDO SIN DESBORDAMIENTO NI TRABAS) ---
    const container = document.getElementById('miidtCarousel');
    const track = document.getElementById('carouselTrack');

    if (container && track) {
        const slides = Array.from(track.querySelectorAll('.tira-carrusel-slide'));
        let currentIndex = 0;
        const tiempoVisible = 4000;
        let intervalo = null;

        function actualizarPosicionCarrusel() {
            track.style.transform = `translate3d(-${currentIndex * 100}%, 0, 0)`;
        }

        function moverTira() {
            if (slides.length <= 1) return;
            currentIndex = (currentIndex + 1) % slides.length;
            actualizarPosicionCarrusel();
        }

        function iniciarCarrusel() {
            if (slides.length > 1 && !intervalo) {
                intervalo = setInterval(moverTira, tiempoVisible);
            }
        }

        function detenerCarrusel() {
            if (intervalo) {
                clearInterval(intervalo);
                intervalo = null;
            }
        }

        if (slides.length > 1) {
            iniciarCarrusel();
            container.addEventListener('mouseenter', detenerCarrusel);
            container.addEventListener('mouseleave', iniciarCarrusel);
            window.addEventListener('resize', actualizarPosicionCarrusel);
        }
    }

    // --- B. MODAL DE VISUALIZACIÓN DE PORTADA (CSR, GEOMÁTICA, TICS) ---
    const modalPortada = document.getElementById('modalPortada');
    if (modalPortada) {
        modalPortada.addEventListener('show.bs.modal', function(event) {
            const button = event.relatedTarget;
            if (!button) return;
            const imagenSrc = button.getAttribute('data-imagen-popup');
            const tituloTesis = button.getAttribute('data-titulo');

            const labelEl = document.getElementById('modalPortadaLabel');
            const imgEl = document.getElementById('imagen-modal-portada');
            if (labelEl) labelEl.textContent = tituloTesis;
            if (imgEl) imgEl.src = imagenSrc;
        });
    }

    // --- C. BUSCADOR EN TIEMPO REAL Y FILTRO POR AÑO ---
    const inputBusqueda = document.getElementById('input-busqueda');
    const tarjetasTesis = document.querySelectorAll('.tesis-card');
    const contadorTesis = document.getElementById('contador-tesis');
    const botonesAnio = document.querySelectorAll('.filter-year');

    function filtrarTesis() {
        const texto = inputBusqueda ? inputBusqueda.value.toLowerCase().trim() : '';
        const btnActivo = document.querySelector('.filter-year.active');
        const anioSeleccionado = btnActivo ? btnActivo.getAttribute('data-year') : 'all';
        let visibles = 0;

        tarjetasTesis.forEach(card => {
            const contenido = card.textContent.toLowerCase();
            const coincideTexto = contenido.includes(texto);
            const coincideAnio = (anioSeleccionado === 'all') || contenido.includes(anioSeleccionado);

            if (coincideTexto && coincideAnio) {
                card.style.display = '';
                visibles++;
            } else {
                card.style.display = 'none';
            }
        });

        if (contadorTesis) {
            contadorTesis.textContent = visibles + (visibles === 1 ? ' Tesis mostrada' : ' Tesis mostradas');
        }
    }

    if (inputBusqueda) {
        inputBusqueda.addEventListener('input', filtrarTesis);
    }

    botonesAnio.forEach(btn => {
        btn.addEventListener('click', function() {
            botonesAnio.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            filtrarTesis();
        });
    });

    // --- D. TARJETAS FLIP PARA PANTALLAS TÁCTILES (INICIO) ---
    const flipCards = document.querySelectorAll('.flip-card');
    flipCards.forEach(card => {
        card.addEventListener('click', function() {
            this.classList.toggle('flipped');
        });
    });

    // --- E. DESPLEGABLE NAVBAR AL PASAR EL MOUSE ---
    const dropdown = document.querySelector('.nav-item.dropdown');
    if (dropdown) {
        dropdown.addEventListener('mouseenter', function() {
            if (window.innerWidth > 991) {
                const menu = this.querySelector('.dropdown-menu');
                const toggle = this.querySelector('.dropdown-toggle');
                if (menu && toggle) {
                    menu.classList.add('show');
                    toggle.setAttribute('aria-expanded', 'true');
                }
            }
        });
        dropdown.addEventListener('mouseleave', function() {
            if (window.innerWidth > 991) {
                const menu = this.querySelector('.dropdown-menu');
                const toggle = this.querySelector('.dropdown-toggle');
                if (menu && toggle) {
                    menu.classList.remove('show');
                    toggle.setAttribute('aria-expanded', 'false');
                }
            }
        });
    }
});

// =========================================================================
// 3. ASISTENTE VIRTUAL / CHATBOT MIIDT
// =========================================================================
const menuOptions = [
    { 
        id: 'perfil', 
        label: 'Mi Perfil', 
        icon: 'fa-user-circle', 
        action: 'openProfile' 
    },
    { 
        id: 'convocatoria', 
        label: 'Convocatoria', 
        icon: 'fa-file-signature', 
        pagesHtml: [
            { title: 'Convocatoria General', url: 'tablas/convocatoria.html' },
            { title: 'Requisitos de Ingreso', url: 'independiente/Requisitos.html' },
            { title: 'Reinscripción ', url: 'independiente/Reinscripción.html' }
        ],
        pagesPdf: [
            { title: 'Convocatoria', url: 'pdf/convocatoria_Miidt.pdf' }
        ]
    },
    { 
        id: 'vinculacion', 
        label: 'Vinculación', 
        icon: 'fa-handshake', 
        pagesHtml: [
            { title: 'Proyectos de Vinculación ', url: 'independiente/Vinculación.html' },
            { title: 'Convenios', url: 'independiente/Convenio.html' },
            { title: 'Patentes', url: 'independiente/Patentes.html' }
        ],
        pagesPdf: [
            { title: 'Catálogo de Vinculación', url: 'pdf/vinculacion.pdf' }
        ]
    },
    { 
        id: 'eventos', 
        label: 'Eventos', 
        icon: 'fa-calendar-days', 
        pagesHtml: [
            { title: 'Galeria de Eventos ', url: 'independiente/Galeria_Eventos.html' },
            { title: 'Talleres y Congresos', url: 'tablas/talleres.html' }
        ],
        pagesPdf: [
            { title: 'Programa Anual', url: 'pdf/eventos.pdf' }
        ]
    },
    { 
        id: 'normas', 
        label: 'Normas y Reglamentos', 
        icon: 'fa-scale-balanced', 
        pagesHtml: [
            { title: 'Normas y Reglamentos', url: 'independiente/Normas y Reglamentos.html' },
            { title: 'Lineamientos de Titulación', url: 'tablas/titulacion.html' }
        ],
        pagesPdf: [
            { title: 'Reglamento General (PDF)', url: 'pdf/normas_reglamentos.pdf' }
        ]
    },
    { 
        id: 'galeria', 
        label: 'Galería', 
        icon: 'fa-images', 
        pagesHtml: [
            { title: 'Galería de Eventos', url: 'tablas/galeria_eventos.html' }
        ],
        pagesPdf: [
            { title: 'Instalaciones', url: 'pdf/infraestructura_MIIDT.pdf' }
        ]
    },
    { 
        id: 'productividad', 
        label: 'Productividad Académica', 
        icon: 'fa-chart-line', 
        pagesHtml: [
            { title: 'Productividad', url: 'independiente/Productividad.html' },
            { title: 'Repositorio MIIDT', url: 'independiente/RepositorioMiidt.html' }
        ],
        pagesPdf: [
            { title: 'Informe de Productividad', url: 'pdf/productividad.pdf' }
        ]
    },
    { 
        id: 'soporte', 
        label: 'Soporte Técnico', 
        icon: 'fa-headset', 
        pagesHtml: [
            { title: 'Preguntas Frecuentes', url: 'tablas/soporte.html' },
            { title: 'Mesa de Ayuda', url: 'tablas/contacto_soporte.html' }
        ],
        pagesPdf: [
            { title: 'Manual de Usuario', url: 'pdf/soporte.pdf' }
        ]
    }
];

function previewFotoArchivo(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            tempFotoBase64 = e.target.result;
        };
        reader.readAsDataURL(file);
    }
}

function limpiarCamposFormulario() {
    const form = document.getElementById('authForm');
    if (form) form.reset();
    tempFotoBase64 = null;
}

function mostrarFormulario(modo) {
    modoAuth = modo;
    document.getElementById('authMenu').classList.add('hidden');
    document.getElementById('authFormContainer').classList.remove('hidden');

    const campos = ['campoNombre', 'campoCarrera', 'campoCorreo', 'campoFoto', 'campoPass'];
    const inputs = ['inputNombre', 'inputCarrera', 'inputCorreo', 'inputPass'];

    if (modo === 'register') {
        document.getElementById('formTitle').textContent = 'Registro de Alumno';
        campos.forEach(id => { const el = document.getElementById(id); if (el) el.classList.remove('hidden'); });
        inputs.forEach(id => { const el = document.getElementById(id); if (el) el.required = true; });
        document.getElementById('btnSubmitAuth').textContent = 'Registrar e Ingresar';
    } else {
        document.getElementById('formTitle').textContent = 'Acceso con Matrícula';
        campos.forEach(id => { const el = document.getElementById(id); if (el) el.classList.add('hidden'); });
        inputs.forEach(id => { const el = document.getElementById(id); if (el) el.required = false; });
        document.getElementById('btnSubmitAuth').textContent = 'Ingresar';
    }
}

function cancelarFormulario() {
    const formCont = document.getElementById('authFormContainer');
    const authMenu = document.getElementById('authMenu');
    if (formCont) formCont.classList.add('hidden');
    if (authMenu) authMenu.classList.remove('hidden');
    limpiarCamposFormulario();
}

function procesarAuth(e) {
    e.preventDefault();
    const matricula = document.getElementById('inputMatricula').value.trim();
    const nombreInput = document.getElementById('inputNombre') ? document.getElementById('inputNombre').value.trim() : '';
    const carreraInput = document.getElementById('inputCarrera') ? document.getElementById('inputCarrera').value.trim() : '';
    const correoInput = document.getElementById('inputCorreo') ? document.getElementById('inputCorreo').value.trim() : '';
    const fotoUrlInput = document.getElementById('inputFotoUrl') ? document.getElementById('inputFotoUrl').value.trim() : '';

    const savedProfileKey = `miidt_profile_${matricula}`;
    const savedProfile = localStorage.getItem(savedProfileKey);
    let fotoFinal = tempFotoBase64 || fotoUrlInput;

    if (modoAuth === 'register') {
        currentUser = {
            nombre: nombreInput || `Alumno ${matricula}`,
            matricula: matricula,
            carrera: carreraInput || 'No especificada',
            correo: correoInput || `${matricula}@uagro.mx`,
            foto: fotoFinal || "https://via.placeholder.com/80?text=Alumno",
            tipo: 'alumno'
        };
        localStorage.setItem(savedProfileKey, JSON.stringify(currentUser));
    } else {
        if (savedProfile) {
            currentUser = JSON.parse(savedProfile);
        } else {
            currentUser = {
                nombre: `Alumno ${matricula}`,
                matricula: matricula,
                carrera: 'No especificada',
                correo: `${matricula}@uagro.mx`,
                foto: fotoFinal || "https://via.placeholder.com/80?text=Alumno",
                tipo: 'alumno'
            };
            localStorage.setItem(savedProfileKey, JSON.stringify(currentUser));
        }
    }

    localStorage.setItem('miidt_active_user', JSON.stringify(currentUser));
    limpiarCamposFormulario();
    iniciarChatbotConSesion();
}

function entrarComoInvitado() {
    currentUser = { nombre: 'Invitado', matricula: null, carrera: 'N/A', correo: 'N/A', foto: BOT_AVATAR_URL, tipo: 'invitado' };
    localStorage.setItem('miidt_active_user', JSON.stringify(currentUser));
    iniciarChatbotConSesion();
}

function iniciarChatbotConSesion() {
    document.getElementById('authScreen').classList.add('hidden');
    document.getElementById('chatMessages').classList.remove('hidden');
    document.getElementById('chatInputArea').classList.remove('hidden');

    document.getElementById('userInfoSubtitle').textContent = currentUser.tipo === 'invitado'
        ? 'Modo Invitado'
        : `Matrícula: ${currentUser.matricula}`;

    const headerAvatar = document.getElementById('headerUserAvatar');
    if (currentUser.tipo === 'alumno' && currentUser.foto) {
        headerAvatar.src = currentUser.foto;
        document.getElementById('btnVerPerfilHeader').classList.remove('hidden');
    } else {
        headerAvatar.src = BOT_AVATAR_URL;
        document.getElementById('btnVerPerfilHeader').classList.add('hidden');
    }

    const chatMessages = document.getElementById('chatMessages');
    chatMessages.innerHTML = '';

    let saludo = currentUser.tipo === 'invitado'
        ? `¡Hola! 👋 Has ingresado en modo <strong>Invitado</strong>.`
        : `¡Bienvenido, <strong>${currentUser.nombre}</strong>! 👋`;

    const bienvenidaText = `${saludo}<br>Bienvenido al Asistente Virtual de la <strong>Maestría en Ingeniería para la Innovación y Desarrollo Tecnológico (MIIDT)</strong>.<br><br>¿En qué puedo ayudarte hoy? Selecciona una de las siguientes opciones:`;

    appendBotMessage(bienvenidaText, true);
}

function reiniciarChat() {
    localStorage.removeItem('miidt_active_user');
    document.getElementById('authScreen').classList.remove('hidden');
    document.getElementById('chatMessages').classList.add('hidden');
    document.getElementById('chatInputArea').classList.add('hidden');
    document.getElementById('userInfoSubtitle').textContent = 'Universidad Autónoma de Guerrero';
    document.getElementById('headerUserAvatar').src = BOT_AVATAR_URL;
    document.getElementById('btnVerPerfilHeader').classList.add('hidden');
    cancelarFormulario();
    currentUser = null;
}

function verPerfilAlumno() {
    if (!currentUser || currentUser.tipo === 'invitado') {
        alert("Ingresaste en Modo Invitado. Para ver perfil, regístrate como alumno.");
        return;
    }

    const savedProfile = localStorage.getItem(`miidt_profile_${currentUser.matricula}`);
    if (savedProfile) {
        const profileData = JSON.parse(savedProfile);
        currentUser.foto = profileData.foto || currentUser.foto;
        currentUser.carrera = profileData.carrera || currentUser.carrera;
    }

    document.getElementById('modalProfileImg').src = currentUser.foto;
    document.getElementById('modalProfileName').textContent = currentUser.nombre;
    document.getElementById('modalProfileMatricula').textContent = `Matrícula: ${currentUser.matricula}`;
    if (document.getElementById('modalProfileCarrera')) {
        document.getElementById('modalProfileCarrera').textContent = currentUser.carrera || 'No especificada';
    }
    document.getElementById('modalProfileEmail').textContent = currentUser.correo;
    document.getElementById('profileModal').classList.remove('hidden');
}

function cerrarPerfilModal() {
    document.getElementById('profileModal').classList.add('hidden');
}

function appendBotMessage(htmlContent, showMenu = false) {
    const chatMessages = document.getElementById('chatMessages');
    let optionsHtml = '';

    if (showMenu) {
        optionsHtml = `
            <div class="mt-3 grid grid-cols-1 gap-2">
                ${menuOptions.map(opt => `
                    <button onclick="handleOptionClick('${opt.id}')" class="w-full text-left px-3.5 py-2.5 bg-white border border-slate-200 hover:border-[#0c3c78] hover:bg-blue-50/50 text-slate-700 hover:text-[#0c3c78] rounded-xl text-xs font-semibold transition-all flex items-center justify-between group shadow-sm">
                        <span class="flex items-center gap-2.5">
                            <i class="fa-solid ${opt.icon} text-uagro-blue group-hover:scale-110 transition-transform"></i>
                            ${opt.label}
                        </span>
                        <i class="fa-solid fa-chevron-right text-[10px] opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all"></i>
                    </button>
                `).join('')}
            </div>
        `;
    }

    const messageStructure = `
        <div class="flex items-start gap-2.5 animate-fade-in">
            <img src="${BOT_AVATAR_URL}" alt="Bot" class="w-8 h-8 rounded-full object-cover border border-slate-200 shadow-sm flex-shrink-0 mt-0.5" onerror="this.src='https://via.placeholder.com/32?text=MIIDT'">
            <div class="max-w-[85%] bg-white border border-slate-100 text-slate-800 text-xs sm:text-sm p-3.5 rounded-2xl rounded-tl-none shadow-sm leading-relaxed">
                ${htmlContent}
                ${optionsHtml}
            </div>
        </div>
    `;

    chatMessages.insertAdjacentHTML('beforeend', messageStructure);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function appendUserMessage(text) {
    const chatMessages = document.getElementById('chatMessages');
    const messageStructure = `
        <div class="flex items-end justify-end gap-2 animate-fade-in">
            <div class="max-w-[80%] bg-uagro-blue text-white text-xs sm:text-sm p-3 rounded-2xl rounded-tr-none shadow-md leading-relaxed">
                ${text}
            </div>
        </div>
    `;
    chatMessages.insertAdjacentHTML('beforeend', messageStructure);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function handleOptionClick(optionId) {
    const selectedOption = menuOptions.find(opt => opt.id === optionId);
    if (!selectedOption) return;

    if (selectedOption.action === 'openProfile') {
        verPerfilAlumno();
        return;
    }

    appendUserMessage(selectedOption.label);

    setTimeout(() => {
        let responseText = `Has seleccionado <strong>${selectedOption.label}</strong>. Elige el documento o vista que deseas consultar:`;
        let htmlButtons = '';
        let pdfButtons = '';

        if (selectedOption.pagesHtml && selectedOption.pagesHtml.length > 0) {
            htmlButtons = selectedOption.pagesHtml.map(page => `
                <button onclick="openHtmlModal('${page.url}', '${page.title}')" class="w-full py-2 px-4 bg-uagro-blue hover:bg-blue-900 text-white font-medium text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-2">
                    <i class="fa-solid fa-code"></i> Ver ${page.title} (HTML)
                </button>
            `).join('');
        }

        if (selectedOption.pagesPdf && selectedOption.pagesPdf.length > 0) {
            pdfButtons = selectedOption.pagesPdf.map(pdf => `
                <button onclick="openPdfModal('${pdf.url}', '${pdf.title}')" class="w-full py-2 px-4 bg-red-600 hover:bg-red-700 text-white font-medium text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-2">
                    <i class="fa-solid fa-file-pdf"></i> Ver ${pdf.title} (PDF)
                </button>
            `).join('');
        }

        const actionButtonsHtml = `
            <p class="mb-3">${responseText}</p>
            <div class="space-y-2">
                ${htmlButtons}
                ${pdfButtons}
            </div>
            <button onclick="mostrarMenuNuevamente()" class="w-full mt-3 py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-medium text-[11px] rounded-lg transition-all text-center">
                ← Volver al Menú Principal
            </button>
        `;

        appendBotMessage(actionButtonsHtml, false);
    }, 400);
}

function mostrarMenuNuevamente() {
    appendBotMessage("¿Deseas consultar alguna otra sección?", true);
}

function enviarMensajeUsuario() {
    const input = document.getElementById('userInput');
    const text = input.value.trim();
    if (!text) return;

    appendUserMessage(text);
    input.value = '';

    setTimeout(() => {
        appendBotMessage(`Gracias por escribirnos. Para brindarte una respuesta precisa sobre tu consulta, por favor elige una de las opciones del menú principal:`, true);
    }, 500);
}

function handleKeyPress(e) {
    if (e.key === 'Enter') enviarMensajeUsuario();
}

function openHtmlModal(htmlUrl, title = "Visualizador HTML") {
    let htmlModal = document.getElementById('modalHtmlViewer');
    if (!htmlModal) {
        const modalStructure = `
            <div id="modalHtmlViewer" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm hidden z-50 flex items-center justify-center p-2 sm:p-4 animate-fade-in">
                <div class="bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden border border-slate-200">
                    <div class="p-4 bg-uagro-blue text-white flex justify-between items-center shadow-md">
                        <div class="flex items-center gap-2.5">
                            <i class="fa-solid fa-code text-lg"></i>
                            <h3 id="htmlModalTitle" class="font-bold text-sm sm:text-base tracking-wide">${title}</h3>
                        </div>
                        <button onclick="closeHtmlModal()" class="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors">
                            <i class="fa-solid fa-xmark text-xl"></i>
                        </button>
                    </div>
                    <div class="flex-1 bg-slate-50 relative overflow-hidden">
                        <iframe id="htmlFrame" class="w-full h-full border-none" src="" title="Visor HTML"></iframe>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalStructure);
        htmlModal = document.getElementById('modalHtmlViewer');
    }
    document.getElementById('htmlModalTitle').textContent = title;
    document.getElementById('htmlFrame').src = htmlUrl;
    htmlModal.classList.remove('hidden');
}

function closeHtmlModal() {
    const htmlModal = document.getElementById('modalHtmlViewer');
    if (htmlModal) {
        htmlModal.classList.add('hidden');
        document.getElementById('htmlFrame').src = "";
    }
}

function openPdfModal(pdfUrl, title = "Documento PDF") {
    let pdfModal = document.getElementById('modalPdfViewer');
    if (!pdfModal) {
        const modalStructure = `
            <div id="modalPdfViewer" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm hidden z-50 flex items-center justify-center p-2 sm:p-4 animate-fade-in">
                <div class="bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden border border-slate-200">
                    <div class="p-4 bg-red-700 text-white flex justify-between items-center shadow-md">
                        <div class="flex items-center gap-2.5">
                            <i class="fa-solid fa-file-pdf text-lg"></i>
                            <h3 id="pdfModalTitle" class="font-bold text-sm sm:text-base tracking-wide">${title}</h3>
                        </div>
                        <button onclick="closePdfModal()" class="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors">
                            <i class="fa-solid fa-xmark text-xl"></i>
                        </button>
                    </div>
                    <div class="flex-1 bg-slate-100 relative overflow-hidden">
                        <iframe id="pdfFrame" class="w-full h-full border-none" src="" title="Visor PDF"></iframe>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalStructure);
        pdfModal = document.getElementById('modalPdfViewer');
    }
    document.getElementById('pdfModalTitle').textContent = title;
    document.getElementById('pdfFrame').src = pdfUrl;
    pdfModal.classList.remove('hidden');
}

function closePdfModal() {
    const pdfModal = document.getElementById('modalPdfViewer');
    if (pdfModal) {
        pdfModal.classList.add('hidden');
        document.getElementById('pdfFrame').src = "";
    }
}
