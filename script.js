// --- Audio Synthesizer (Web Audio API) ---
let audioCtx = null;
let ambientSource = null;
let ambientGain = null;
let isAudioEnabled = false;

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

// Synthesizes a referee whistle
function playWhistle(type = 'short') {
    initAudio();
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    
    const now = audioCtx.currentTime;
    
    // Whistles use two high-frequency oscillators to create a "beating" effect
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();

    osc1.type = 'sine';
    osc2.type = 'sine';
    
    // Base frequency around 1000Hz - 2000Hz
    osc1.frequency.setValueAtTime(1000, now);
    osc2.frequency.setValueAtTime(1035, now); // slightly detuned for the whistle warble
    
    // Add rapid vibrato
    const vibrato = audioCtx.createOscillator();
    const vibratoGain = audioCtx.createGain();
    vibrato.frequency.value = 30; // 30 Hz warble
    vibratoGain.gain.value = 40; // modulate frequency by 40Hz
    
    vibrato.connect(vibratoGain);
    vibratoGain.connect(osc1.frequency);
    vibratoGain.connect(osc2.frequency);
    
    // Whistle shape
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1000, now);
    filter.Q.setValueAtTime(5, now);

    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(filter);
    filter.connect(audioCtx.destination);

    // Playback duration
    vibrato.start(now);
    osc1.start(now);
    osc2.start(now);

    triggerVisualizerPulse();

    if (type === 'short') {
        gainNode.gain.setValueAtTime(0.01, now);
        gainNode.gain.linearRampToValueAtTime(0.12, now + 0.05);
        gainNode.gain.setValueAtTime(0.12, now + 0.25);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        
        vibrato.stop(now + 0.4);
        osc1.stop(now + 0.4);
        osc2.stop(now + 0.4);
    } else if (type === 'long') {
        gainNode.gain.setValueAtTime(0.01, now);
        gainNode.gain.linearRampToValueAtTime(0.12, now + 0.05);
        gainNode.gain.setValueAtTime(0.12, now + 0.75);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
        
        vibrato.stop(now + 1.0);
        osc1.stop(now + 1.0);
        osc2.stop(now + 1.0);
    } else if (type === 'triple') {
        // Three rapid whistles for full-time
        const duration = 0.25;
        const gap = 0.1;
        
        [0, 1, 2].forEach(i => {
            const start = now + i * (duration + gap);
            const peak = start + 0.05;
            const end = start + duration;
            
            // Create separate gain nodes for scheduling envelope
            const gNode = audioCtx.createGain();
            osc1.connect(gNode);
            osc2.connect(gNode);
            gNode.connect(filter);
            
            gNode.gain.setValueAtTime(0.001, start);
            gNode.gain.linearRampToValueAtTime(0.12, peak);
            gNode.gain.setValueAtTime(0.12, start + 0.2);
            gNode.gain.exponentialRampToValueAtTime(0.001, end);
        });
        
        vibrato.stop(now + 1.2);
        osc1.stop(now + 1.2);
        osc2.stop(now + 1.2);
    }
}

// Generates white noise for crowd roar
function createNoiseBuffer() {
    const bufferSize = audioCtx.sampleRate * 4; // 4 seconds of noise
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    return buffer;
}

// Synthesizes a crowd roar (cheering)
function playCrowdRoar(intensity = 'medium') {
    initAudio();
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    
    const now = audioCtx.currentTime;
    const noise = audioCtx.createBufferSource();
    noise.buffer = createNoiseBuffer();
    
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.8;

    const gainNode = audioCtx.createGain();
    
    noise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    // Dynamic bandpass sweeping and volume envelope
    if (intensity === 'high') {
        // Big Goal Cheer
        filter.frequency.setValueAtTime(250, now);
        filter.frequency.exponentialRampToValueAtTime(750, now + 0.4);
        filter.frequency.linearRampToValueAtTime(550, now + 1.5);
        filter.frequency.exponentialRampToValueAtTime(150, now + 3.8);

        gainNode.gain.setValueAtTime(0.001, now);
        gainNode.gain.linearRampToValueAtTime(0.28, now + 0.3); // loud start
        gainNode.gain.linearRampToValueAtTime(0.20, now + 1.5); // sustained
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 3.8); // fade out
    } else {
        // Medium cheer / reaction
        filter.frequency.setValueAtTime(200, now);
        filter.frequency.exponentialRampToValueAtTime(550, now + 0.5);
        filter.frequency.linearRampToValueAtTime(400, now + 1.2);
        filter.frequency.exponentialRampToValueAtTime(150, now + 2.5);

        gainNode.gain.setValueAtTime(0.001, now);
        gainNode.gain.linearRampToValueAtTime(0.15, now + 0.4);
        gainNode.gain.linearRampToValueAtTime(0.08, now + 1.2);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 2.5);
    }
    
    noise.start(now);
    triggerVisualizerPulse(intensity === 'high' ? 2000 : 1000);
}

// Synthesizes looping ambient stadium hum
function startAmbientStadium() {
    initAudio();
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    
    // Stop existing if any
    stopAmbientStadium();
    
    const now = audioCtx.currentTime;
    ambientSource = audioCtx.createBufferSource();
    
    // Generate 6 seconds buffer
    const bufferSize = audioCtx.sampleRate * 6;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    
    // Create pink-ish stadium roar rumble
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
        b6 = white * 0.115926;
        data[i] = pink * 0.08; // scale down
    }
    
    ambientSource.buffer = buffer;
    ambientSource.loop = true;
    
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, now); // low pitch rumble
    
    ambientGain = audioCtx.createGain();
    ambientGain.gain.setValueAtTime(0.001, now);
    ambientGain.gain.linearRampToValueAtTime(0.04, now + 1.5); // soft rumble
    
    ambientSource.connect(filter);
    filter.connect(ambientGain);
    ambientGain.connect(audioCtx.destination);
    
    ambientSource.start(now);
}

function stopAmbientStadium() {
    if (ambientSource) {
        try {
            ambientSource.stop();
        } catch(e){}
        ambientSource = null;
    }
}

function toggleAmbientSound() {
    const btn = document.getElementById('btn-sound-toggle');
    isAudioEnabled = !isAudioEnabled;
    
    if (isAudioEnabled) {
        btn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
        btn.classList.add('active');
        btn.style.color = '#fff';
        btn.style.background = 'rgba(255,183,0,0.2)';
        initAudio();
        startAmbientStadium();
    } else {
        btn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
        btn.classList.remove('active');
        btn.style.color = '';
        btn.style.background = '';
        stopAmbientStadium();
    }
}

function triggerVisualizerPulse(durationMs = 800) {
    const pulse = document.getElementById('audio-visualizer-pulse');
    pulse.classList.add('active');
    setTimeout(() => {
        pulse.classList.remove('active');
    }, durationMs);
}


// --- Global Mode Toggling ---
let currentMode = 'countdown'; // 'countdown' or 'simulator'

function switchMode(mode) {
    if (currentMode === mode) return;
    currentMode = mode;

    const btnCountdown = document.getElementById('btn-countdown');
    const btnSimulator = document.getElementById('btn-simulator');
    const countdownSec = document.getElementById('countdown-display-section');
    const simulatorSec = document.getElementById('simulator-display-section');
    const titleElement = document.getElementById('dynamic-title');
    const indicatorLbl = document.getElementById('match-indicator-lbl');

    if (mode === 'countdown') {
        btnCountdown.classList.add('active');
        btnSimulator.classList.remove('active');
        countdownSec.classList.remove('hidden');
        simulatorSec.classList.add('hidden');
        indicatorLbl.innerHTML = '<span class="live-dot"></span> FRANÇA X INGLATERRA';
        
        // Re-enable ambient rumble if sound on
        if (isAudioEnabled) startAmbientStadium();
        
        updateCountdownDisplay(); // update title back to countdown minutes
    } else {
        btnCountdown.classList.remove('active');
        btnSimulator.classList.add('active');
        countdownSec.classList.add('hidden');
        simulatorSec.classList.remove('hidden');
        indicatorLbl.innerHTML = '<span class="live-dot" style="background-color:#2ecc71;box-shadow:0 0 10px #2ecc71;"></span> ARENA EURO - MASSACRE AO VIVO';
        
        // Update title to match simulator state
        updateSimulatorTitle();
        
        if (isAudioEnabled && !simInterval) {
            startAmbientStadium();
        }
    }
}


// --- Countdown Timer Logic ---

// Default Target Date: July 14, 2026, at 16:00:00 (Brasilia Time)
let targetDate = new Date(2026, 6, 14, 16, 0, 0); 

let countdownInterval = null;

function updateCountdownDisplay() {
    const now = new Date();
    const timeDiff = targetDate - now;
    
    const daysEl = document.getElementById('days');
    const hoursEl = document.getElementById('hours');
    const minutesEl = document.getElementById('minutes');
    const secondsEl = document.getElementById('seconds');
    const minutesCount = document.getElementById('minutes-count');
    const titleElement = document.getElementById('dynamic-title');
    
    if (timeDiff <= 0) {
        // Timer reached zero
        daysEl.textContent = '00';
        hoursEl.textContent = '00';
        minutesEl.textContent = '00';
        secondsEl.textContent = '00';
        minutesCount.textContent = '0';
        
        titleElement.innerHTML = `O JOGO COMEÇOU! CORRE QUE A ESPANHA TÁ PRONTA PARA DAR UM CACETE NA FRANÇA!`;
        document.title = "O Jogo Começou! - Espanha vs França";
        return;
    }
    
    // Calculations
    const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((timeDiff % (1000 * 60)) / 1000);
    
    // Total remaining minutes (rounded up)
    const totalMinutes = Math.ceil(timeDiff / (1000 * 60));
    
    // Update elements
    daysEl.textContent = String(days).padStart(2, '0');
    hoursEl.textContent = String(hours).padStart(2, '0');
    minutesEl.textContent = String(minutes).padStart(2, '0');
    secondsEl.textContent = String(seconds).padStart(2, '0');
    
    if (currentMode === 'countdown') {
        minutesCount.textContent = totalMinutes;
        titleElement.innerHTML = `FALTAM <span class="minutes-glow" id="minutes-count">${totalMinutes}</span> MINUTOS PARA A ESPANHA DAR UM CACETE NA FRANÇA!`;
        document.title = `Faltam ${totalMinutes}m | Espanha vs França`;
    }
}

function startCountdown() {
    updateCountdownDisplay();
    if (countdownInterval) clearInterval(countdownInterval);
    countdownInterval = setInterval(updateCountdownDisplay, 1000);
}


// --- Simulator Logic ---

let simPlaying = false;
let simTime = 0; // in game minutes
let simHalf = 1; // 1 = first half, 2 = second half
let simSpeed = 1; // 1 = 1s per game min, 10 = 100ms per game min
let scoreEsp = 0;
let scoreFra = 0;
let simInterval = null;

// Commentary data timeline
const matchEvents = {
    // Minute: [scoreEspChange, scoreFraChange, description, soundEffectType, isEspGoal]
    0: [0, 0, "Juiz apita o início do massacre! Espanha e França cara a cara. Lamine Yamal dá uma encarada em Mbappé antes de tocar na bola.", "long", false],
    5: [0, 0, "Yamal faz uma fila na lateral direita! Deixa dois defensores franceses no chão e toca de letra.", null, false],
    12: [0, 0, "Mbappé tenta arrancar em velocidade, mas é facilmente interceptado por Carvajal. Lamine Yamal grita: 'Da próxima vez corre de verdade!'", null, false],
    20: [1, 0, "GOOOOOOOOOOOOOOOOOOL DE ESPANHA!! Lamine Yamal recebe na entrada da área, limpa para o meio e manda na gaveta! Sem chances para o goleiro! O massacre começou!", "high", true],
    33: [0, 0, "Mbappé tenta responder chutando de fora da área. A bola sai pela lateral, batendo no rosto de um torcedor francês que chorava na arquibancada.", null, false],
    41: [0, 0, "Yamal dá um drible elástico desconcertante em Theo Hernández, que cai pedindo atendimento médico devido a tontura extrema.", null, false],
    45: [0, 0, "Fim do primeiro tempo! O juiz apita. A França respira por aparelhos e os jogadores saem desolados para o vestiário.", "long", false],
    46: [0, 0, "Começa o segundo tempo! A seleção espanhola volta com fome de mais gols. Yamal já começa rabiscando.", "short", false],
    54: [0, 0, "Mbappé desiste de correr e começa a reclamar do vento, da grama, da arbitragem e de como Paris era mais ensolarada.", null, false],
    65: [2, 0, "GOOOOOOOOOOL DE ESPANHA!! Yamal faz cruzamento milimétrico com a parte externa do pé e Dani Olmo chega de peixinho para ampliar! Que vareio de bola!", "high", true],
    73: [0, 0, "Mbappé tenta pedir falta alegando que 'a bola está muito rápida', mas o juiz manda seguir o jogo e manda ele parar com o chororô.", null, false],
    82: [3, 0, "GOOOOOOOOOOL DE ESPANHA!! Yamal enfia uma bola espetacular de trivela para Nico Williams, que deixa o goleiro francês no vácuo e rola suavemente para o fundo da rede! 3 a 0!", "high", true],
    89: [0, 0, "Mbappé é flagrado pela câmera enxugando as lágrimas na camisa. A torcida espanhola canta em uníssono: 'Canta e não chora!'", null, false],
    90: [0, 0, "FIM DO MASSACRE! O árbitro apita três vezes! Espanha dá um cacete histórico e humilhante de 3 a 0 na França. Lamine Yamal sai de campo nos braços do povo, coroado rei!", "triple", false]
};

function updateSimulatorTitle() {
    const titleElement = document.getElementById('dynamic-title');
    if (!simPlaying && simTime === 0) {
        titleElement.innerHTML = `PRONTO PARA O MASSACRE? INICIE O SIMULADOR!`;
        return;
    }
    
    if (simTime >= 90) {
        titleElement.innerHTML = `FIM DE JOGO! ESPANHA DEU UM CACETE HISTÓRICO NA FRANÇA POR ${scoreEsp}x${scoreFra}!`;
        document.title = `Fim: ESP ${scoreEsp} - ${scoreFra} FRA`;
    } else {
        titleElement.innerHTML = `AO VIVO: ESPANHA DANDO UM CACETE NA FRANÇA (${scoreEsp} x ${scoreFra})`;
        document.title = `ESP ${scoreEsp} - ${scoreFra} FRA | Ao Vivo`;
    }
}

function updateScoreboard() {
    document.getElementById('score-esp').textContent = scoreEsp;
    document.getElementById('score-fra').textContent = scoreFra;
    document.getElementById('sim-time').textContent = `${String(simTime).padStart(2, '0')}:00`;
    document.getElementById('sim-half').textContent = simHalf === 1 ? '1ºT' : '2ºT';
}

function addCommentary(time, text, type = 'normal') {
    const log = document.getElementById('commentary-log');
    const entry = document.createElement('div');
    entry.className = `commentary-entry ${type}`;
    
    if (time !== null) {
        entry.innerHTML = `<span class="time">${time}'</span> ${text}`;
    } else {
        entry.innerHTML = text;
    }
    
    log.appendChild(entry);
    log.scrollTop = log.scrollHeight; // Auto scroll down
}

function toggleSimulator() {
    const btn = document.getElementById('btn-sim-start');
    const speedBtn = document.getElementById('btn-sim-speed');
    const statusBadge = document.getElementById('simulator-status');
    
    if (simPlaying) {
        // Pause
        simPlaying = false;
        clearInterval(simInterval);
        simInterval = null;
        btn.innerHTML = '<i class="fa-solid fa-play"></i> Continuar Massacre';
        btn.classList.remove('playing');
        statusBadge.className = 'status-badge status-idle';
        statusBadge.textContent = 'Pausado';
    } else {
        // Play
        simPlaying = true;
        btn.innerHTML = '<i class="fa-solid fa-pause"></i> Pausar Massacre';
        btn.classList.add('playing');
        speedBtn.removeAttribute('disabled');
        statusBadge.className = 'status-badge status-running';
        statusBadge.textContent = 'Em Jogo';
        
        // If starting from 0, clear log
        if (simTime === 0) {
            document.getElementById('commentary-log').innerHTML = '';
            scoreEsp = 0;
            scoreFra = 0;
            simHalf = 1;
            updateScoreboard();
        }
        
        runSimulatorLoop();
    }
    updateSimulatorTitle();
}

function runSimulatorLoop() {
    const intervalMs = simSpeed === 1 ? 1000 : 120;
    
    if (simInterval) clearInterval(simInterval);
    
    simInterval = setInterval(() => {
        if (!simPlaying) return;
        
        // Increment time
        simTime++;
        
        // Check half time transition
        if (simTime === 45) {
            simHalf = 1; // display stays as 1ºT until half-time whistle
        } else if (simTime === 46) {
            simHalf = 2;
        }
        
        // Check match events
        if (matchEvents[simTime]) {
            const event = matchEvents[simTime];
            scoreEsp = event[0];
            scoreFra = event[1];
            
            let type = 'normal';
            if (event[4]) {
                type = 'esp-goal';
            } else if (simTime === 0 || simTime === 45 || simTime === 46 || simTime === 90) {
                type = 'system-msg';
            }
            
            addCommentary(simTime, event[2], type);
            updateScoreboard();
            updateSimulatorTitle();
            
            // Sounds
            if (isAudioEnabled) {
                if (event[3] === 'short') playWhistle('short');
                else if (event[3] === 'long') playWhistle('long');
                else if (event[3] === 'triple') playWhistle('triple');
                else if (event[3] === 'high') {
                    playWhistle('short');
                    // Play roar slightly delayed to feel natural
                    setTimeout(() => playCrowdRoar('high'), 100);
                }
            }
        } else {
            // Random gameplay updates (filler)
            if (simTime < 90 && Math.random() < 0.25) {
                const randomFillers = [
                    "Espanha troca passes rápidos na defesa espanhola.",
                    "Lamine Yamal pede a bola na ponta direita.",
                    "Mbappé corre em direção à área, mas esbarra no próprio cadarço.",
                    "Torcida espanhola faz a ola nas arquibancadas.",
                    "O técnico da França balança a cabeça em sinal de desespero.",
                    "Yamal esbanja categoria e sai driblando no meio-campo.",
                    "Mbappé tenta fazer pose de bravo, mas a cara de choro o denuncia."
                ];
                const text = randomFillers[Math.floor(Math.random() * randomFillers.length)];
                addCommentary(simTime, text, 'normal');
            }
        }
        
        updateScoreboard();
        
        // End of match
        if (simTime >= 90) {
            simPlaying = false;
            clearInterval(simInterval);
            simInterval = null;
            
            const btn = document.getElementById('btn-sim-start');
            btn.innerHTML = '<i class="fa-solid fa-rotate-left"></i> Simular Novamente';
            btn.classList.remove('playing');
            
            const speedBtn = document.getElementById('btn-sim-speed');
            speedBtn.setAttribute('disabled', 'true');
            
            const statusBadge = document.getElementById('simulator-status');
            statusBadge.className = 'status-badge status-idle';
            statusBadge.textContent = 'Fim de Jogo';
            
            updateSimulatorTitle();
        }
    }, intervalMs);
}

function toggleSpeed() {
    const btn = document.getElementById('btn-sim-speed');
    if (simSpeed === 1) {
        simSpeed = 10;
        btn.innerHTML = '<i class="fa-solid fa-gauge-high"></i> Velocidade: 10x';
        btn.style.borderColor = 'var(--esp-gold)';
        btn.style.color = 'var(--esp-gold)';
    } else {
        simSpeed = 1;
        btn.innerHTML = '<i class="fa-solid fa-gauge-high"></i> Velocidade: 1x';
        btn.style.borderColor = '';
        btn.style.color = '';
    }
    
    if (simPlaying) {
        runSimulatorLoop(); // restart loop with new speed
    }
}

function resetSimulator() {
    simPlaying = false;
    if (simInterval) clearInterval(simInterval);
    simInterval = null;
    
    simTime = 0;
    simHalf = 1;
    scoreEsp = 0;
    scoreFra = 0;
    
    const btn = document.getElementById('btn-sim-start');
    btn.innerHTML = '<i class="fa-solid fa-play"></i> Iniciar Massacre';
    btn.classList.remove('playing');
    
    const speedBtn = document.getElementById('btn-sim-speed');
    speedBtn.innerHTML = '<i class="fa-solid fa-gauge-high"></i> Velocidade: 1x';
    speedBtn.style.borderColor = '';
    speedBtn.style.color = '';
    speedBtn.setAttribute('disabled', 'true');
    simSpeed = 1;
    
    const statusBadge = document.getElementById('simulator-status');
    statusBadge.className = 'status-badge status-idle';
    statusBadge.textContent = 'Aguardando';
    
    document.getElementById('commentary-log').innerHTML = '<div class="commentary-entry system-msg">Clique em "INICIAR MASSACRE" para começar o jogo!</div>';
    
    updateScoreboard();
    updateSimulatorTitle();
}


// --- Fun Interaction Buttons Logic ---

function triggerYamalDribble() {
    if (!simPlaying && simTime > 0 && simTime < 90) return;
    
    const dynamicSkills = [
        "Lamine Yamal faz malabarismo com a bola, dá um chapéu duplo em Upamecano e uma caneta no zagueiro seguinte. O estádio delira!",
        "Yamal arranca na ponta direita, finta pra esquerda, rola de calcanhar e manda beijo para a torcida francesa.",
        "Drible desconcertante! Lamine Yamal finge que vai passar, dá um corte seco e deixa o lateral francês sentado reclamando do contrato de trabalho.",
        "Yamal avança com passes mágicos, faz o sinal de silêncio para a zaga francesa e segue correndo sorrindo!"
    ];
    
    const randomSkill = dynamicSkills[Math.floor(Math.random() * dynamicSkills.length)];
    const timeLabel = simPlaying ? simTime : null;
    
    addCommentary(timeLabel, `⚡ ${randomSkill}`, 'fun-msg');
    
    if (isAudioEnabled) {
        playCrowdRoar('medium');
    }
}

function triggerMbappeCry() {
    if (!simPlaying && simTime > 0 && simTime < 90) return;
    
    const dynamicCries = [
        "Mbappé para o jogo para reclamar que a grama tem uma tonalidade de verde que atrapalha sua visão periférica.",
        "Kylian Mbappé pede intervenção do VAR alegando que 'o vento espanhol está conspirando contra seu penteado'.",
        "Mbappé senta no gramado, faz bico de emburrado e exige que tragam uma bola que não seja 'tão difícil de chutar'.",
        "Mbappé tenta encarar Yamal, mas acaba chorando baixinho e dizendo que vai contar pro presidente francês."
    ];
    
    const randomCry = dynamicCries[Math.floor(Math.random() * dynamicCries.length)];
    const timeLabel = simPlaying ? simTime : null;
    
    addCommentary(timeLabel, `😢 ${randomCry}`, 'fun-msg');
    
    if (isAudioEnabled) {
        // play a slight whistle to indicate a referee response to complaints
        playWhistle('short');
    }
}


// --- Settings Modal Logic ---

function openSettingsModal() {
    // Fill the date input with the current target date
    const input = document.getElementById('input-target-date');
    
    // Format targetDate to local datetime string (YYYY-MM-DDThh:mm)
    const tzOffset = targetDate.getTimezoneOffset() * 60000; // offset in milliseconds
    const localISOTime = (new Date(targetDate - tzOffset)).toISOString().slice(0, 16);
    input.value = localISOTime;
    
    document.getElementById('settings-modal').classList.add('open');
}

function closeSettingsModal() {
    document.getElementById('settings-modal').classList.remove('open');
}

function saveSettings() {
    const input = document.getElementById('input-target-date');
    if (input.value) {
        targetDate = new Date(input.value);
        startCountdown();
        closeSettingsModal();
        
        // Show status feedback
        const statusTxt = document.getElementById('footer-status-txt');
        statusTxt.textContent = "Temporizador atualizado com sucesso!";
        statusTxt.style.color = 'var(--esp-gold)';
        
        setTimeout(() => {
            statusTxt.textContent = "Espanha x França: O Confronto Inevitável";
            statusTxt.style.color = '';
        }, 3000);
    }
}


// --- App Initialization ---
window.addEventListener('DOMContentLoaded', () => {
    // Start countdown
    startCountdown();
    
    // Preload elements / listeners
    updateScoreboard();
    
    // Handle Esc key to close modal
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeSettingsModal();
        }
    });
});
