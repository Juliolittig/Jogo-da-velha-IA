(() => {
  const cells = [...document.querySelectorAll('.cell')];
  const status = document.querySelector('#status');
  const turnIcon = document.querySelector('#turn-icon');
  const roundNumber = document.querySelector('#round-number');
  const scoreEls = { X: document.querySelector('#score-x'), O: document.querySelector('#score-o') };
  const names = { X: document.querySelector('#name-x'), O: document.querySelector('#name-o') };
  const cards = { X: document.querySelector('#player-card-x'), O: document.querySelector('#player-card-o') };
  const musicButton = document.querySelector('#music-toggle');
  const soundButton = document.querySelector('#sound-toggle');
  const winningLines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  let board = Array(9).fill('');
  let current = 'X';
  let scores = { X: 0, O: 0 };
  let round = 1;
  let finished = false;
  let audioContext;
  let musicTimer;
  let musicStep = 0;
  let musicEnabled = false;
  let soundsEnabled = true;

  async function getAudioContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioContext) audioContext = new AudioContextClass();
    if (audioContext.state === 'suspended') await audioContext.resume();
    return audioContext;
  }

  function playTone(frequency, duration, volume, wave = 'sine', delay = 0) {
    if (!audioContext || audioContext.state !== 'running') return;
    const start = audioContext.currentTime + delay;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  function playMoveSound(mark) {
    if (!soundsEnabled || !audioContext) return;
    playTone(mark === 'X' ? 520 : 390, 0.12, 0.055, mark === 'X' ? 'triangle' : 'sine');
    if (mark === 'O') playTone(585, 0.1, 0.035, 'sine', 0.07);
  }

  function playResultSound(type) {
    if (!soundsEnabled || !audioContext) return;
    if (type === 'win') {
      [523, 659, 784, 1047].forEach((note, index) => playTone(note, 0.2, 0.065, 'triangle', index * 0.11));
    } else {
      playTone(330, 0.22, 0.05, 'sine');
      playTone(247, 0.3, 0.045, 'sine', 0.16);
    }
  }

  const melody = [392, 0, 523, 587, 0, 523, 440, 0, 392, 0, 330, 392, 0, 440, 523, 0];
  const chords = [[196, 247, 294], [174, 220, 262], [131, 165, 196], [147, 185, 220]];
  function musicTick() {
    if (!audioContext || audioContext.state !== 'running') return;
    const step = musicStep % melody.length;
    if (step % 4 === 0) {
      const chord = chords[Math.floor(step / 4)];
      chord.forEach((note, index) => playTone(note, 1.35, index === 0 ? 0.018 : 0.009, 'sine'));
      playTone(chord[0] / 2, 0.58, 0.025, 'triangle');
    }
    if (melody[step]) playTone(melody[step], 0.24, 0.022, 'sine');
    musicStep += 1;
  }

  async function toggleMusic() {
    if (musicEnabled) {
      musicEnabled = false;
      window.clearInterval(musicTimer);
      musicTimer = undefined;
    } else {
      const context = await getAudioContext();
      if (!context) {
        musicButton.textContent = '♫ Áudio indisponível';
        return;
      }
      musicEnabled = true;
      musicStep = 0;
      musicTick();
      musicTimer = window.setInterval(musicTick, 380);
    }
    musicButton.setAttribute('aria-pressed', String(musicEnabled));
    musicButton.classList.toggle('music-on', musicEnabled);
    musicButton.innerHTML = `<span aria-hidden="true">♫</span> Música ${musicEnabled ? 'ligada' : 'desligada'}`;
  }

  const playerName = mark => names[mark].value.trim() || (mark === 'X' ? 'Jogador 1' : 'Jogador 2');
  const updateTurn = () => {
    const isX = current === 'X';
    turnIcon.textContent = isX ? '×' : '○';
    turnIcon.classList.toggle('is-o', !isX);
    status.textContent = `Vez de ${playerName(current)}`;
    cards.X.classList.toggle('active', isX && !finished);
    cards.O.classList.toggle('active', !isX && !finished);
  };

  async function play(index) {
    if (finished || board[index]) return;
    if (!audioContext && soundsEnabled) await getAudioContext();
    board[index] = current;
    const cell = cells[index];
    cell.textContent = current === 'X' ? '×' : '○';
    cell.classList.add(current === 'X' ? 'mark-x' : 'mark-o');
    cell.setAttribute('aria-label', `Casa ${index + 1}, ${playerName(current)}: ${current === 'X' ? 'X' : 'O'}`);
    cell.disabled = true;
    playMoveSound(current);

    const line = winningLines.find(combo => combo.every(i => board[i] === current));
    if (line) {
      finished = true;
      scores[current] += 1;
      scoreEls[current].textContent = scores[current];
      line.forEach(i => cells[i].classList.add('winning'));
      status.textContent = `${playerName(current)} venceu!`;
      playResultSound('win');
      turnIcon.textContent = '✦';
      turnIcon.classList.toggle('is-o', current === 'O');
      cards.X.classList.remove('active');
      cards.O.classList.remove('active');
      cells.forEach(button => { button.disabled = true; });
      return;
    }
    if (board.every(Boolean)) {
      finished = true;
      status.textContent = 'Deu velha! Ninguém pontua.';
      playResultSound('draw');
      turnIcon.textContent = '↔';
      cards.X.classList.remove('active');
      cards.O.classList.remove('active');
      return;
    }
    current = current === 'X' ? 'O' : 'X';
    updateTurn();
  }

  function newRound() {
    board = Array(9).fill('');
    current = 'X';
    finished = false;
    round += 1;
    roundNumber.textContent = `RODADA ${String(round).padStart(2, '0')}`;
    cells.forEach((cell, index) => {
      cell.textContent = '';
      cell.disabled = false;
      cell.classList.remove('mark-x', 'mark-o', 'winning');
      cell.setAttribute('aria-label', `Casa ${index + 1}, vazia`);
    });
    updateTurn();
  }

  cells.forEach(cell => cell.addEventListener('click', () => play(Number(cell.dataset.index))));
  document.querySelector('#new-round').addEventListener('click', newRound);
  musicButton.addEventListener('click', toggleMusic);
  soundButton.addEventListener('click', async () => {
    soundsEnabled = !soundsEnabled;
    if (soundsEnabled) await getAudioContext();
    soundButton.setAttribute('aria-pressed', String(soundsEnabled));
    soundButton.classList.toggle('audio-on', soundsEnabled);
    soundButton.innerHTML = `<span aria-hidden="true">♪</span> Sons ${soundsEnabled ? 'ligados' : 'desligados'}`;
  });
  document.querySelector('#reset-game').addEventListener('click', () => {
    scores = { X: 0, O: 0 };
    scoreEls.X.textContent = '0';
    scoreEls.O.textContent = '0';
    round = 0;
    newRound();
  });
  Object.values(names).forEach(input => input.addEventListener('input', updateTurn));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') newRound();
  });
  updateTurn();
})();
