// ========== 状态 ==========
let currentChapter = null;
let currentIndex = 0;
let score = 0;
let answered = false;
let isWrongMode = false;          // 是否正在复习错题
let wrongList = [];               // 当前错题列表（复习时用）
let questionStates = {};            // 保存本次练习每题的作答状态

// ========== 错题本 localStorage ==========
const WRONG_KEY = 'si_xiang_wrong_book';

function loadWrongBook() {
  try {
    return JSON.parse(localStorage.getItem(WRONG_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveWrongBook(list) {
  localStorage.setItem(WRONG_KEY, JSON.stringify(list));
}

function addToWrongBook(chapterId, qIndex) {
  const book = loadWrongBook();
  const exists = book.some(item => item.chapterId === chapterId && item.qIndex === qIndex);
  if (!exists) {
    book.push({ chapterId, qIndex, time: Date.now() });
    saveWrongBook(book);
  }
}

function removeFromWrongBook(chapterId, qIndex) {
  let book = loadWrongBook();
  book = book.filter(item => !(item.chapterId === chapterId && item.qIndex === qIndex));
  saveWrongBook(book);
}

function clearWrongBook() {
  localStorage.removeItem(WRONG_KEY);
}

// ========== DOM ==========
const homePage = document.getElementById('home');
const quizPage = document.getElementById('quiz');
const resultPage = document.getElementById('result');
const chapterList = document.getElementById('chapterList');
const chapterTitle = document.getElementById('chapterTitle');
const progressText = document.getElementById('progressText');
const progressFill = document.getElementById('progressFill');
const qType = document.getElementById('qType');
const qNumber = document.getElementById('qNumber');
const qText = document.getElementById('qText');
const optionsEl = document.getElementById('options');
const feedback = document.getElementById('feedback');
const submitBtn = document.getElementById('submitBtn');
const nextBtn = document.getElementById('nextBtn');
const scorePercent = document.getElementById('scorePercent');
const scoreDetail = document.getElementById('scoreDetail');
const prevBtn = document.getElementById('prevBtn');
const wrongRepeatCount = document.getElementById('wrongRepeatCount');

const REPEAT_KEY = 'si_xiang_wrong_repeat_count';
wrongRepeatCount.value = localStorage.getItem(REPEAT_KEY) || '3';
wrongRepeatCount.addEventListener('change', () => localStorage.setItem(REPEAT_KEY, wrongRepeatCount.value));

// ========== 首页 ==========
function initHome() {
  chapterList.innerHTML = '';

  // 错题本入口
  const wrongBook = loadWrongBook();
  const wrongItem = document.createElement('div');
  wrongItem.className = 'chapter-item wrong-book';
  wrongItem.innerHTML = `
    <h3>📚 错题本</h3>
    <span class="count">${wrongBook.length} 题</span>
  `;
  wrongItem.addEventListener('click', () => {
    if (wrongBook.length === 0) {
      alert('错题本为空，先去做几道题吧！');
      return;
    }
    startWrongBook();
  });
  chapterList.appendChild(wrongItem);

  // 清空错题本按钮
  if (wrongBook.length > 0) {
    const clearBtn = document.createElement('div');
    clearBtn.className = 'clear-wrong';
    clearBtn.innerHTML = `<button class="btn-clear">清空错题本</button>`;
    clearBtn.querySelector('button').addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm('确定要清空全部错题吗？')) {
        clearWrongBook();
        initHome();
      }
    });
    chapterList.appendChild(clearBtn);
  }

  // 章节列表
  chapters.forEach((ch, idx) => {
    const item = document.createElement('div');
    item.className = 'chapter-item';
    item.innerHTML = `
      <h3>${ch.title}</h3>
      <span class="count">${ch.questions.length} 题</span>
    `;
    item.addEventListener('click', () => startChapter(idx));
    chapterList.appendChild(item);
  });
}

function showPage(page) {
  [homePage, quizPage, resultPage].forEach(p => p.classList.remove('active'));
  page.classList.add('active');
}

// ========== 开始练习 ==========
function startChapter(idx) {
  isWrongMode = false;
  currentChapter = chapters[idx];
  currentIndex = 0;
  score = 0;
  answered = false;
  questionStates = {};
  chapterTitle.textContent = currentChapter.title;
  showPage(quizPage);
  renderQuestion();
}

function startWrongBook() {
  const book = loadWrongBook();
  if (book.length === 0) {
    alert('错题本为空');
    return;
  }
  isWrongMode = true;
  const repeatCount = Math.max(1, Math.min(10, parseInt(wrongRepeatCount.value, 10) || 1));
  const oneRound = book.map(item => {
    const ch = chapters.find(c => c.id === item.chapterId);
    return {
      chapterId: item.chapterId,
      qIndex: item.qIndex,
      question: ch.questions[item.qIndex],
      chapterTitle: ch.title
    };
  });
  wrongList = Array.from({ length: repeatCount }, () => oneRound).flat();
  currentIndex = 0;
  score = 0;
  answered = false;
  questionStates = {};
  chapterTitle.textContent = '错题本复习';
  showPage(quizPage);
  renderQuestion();
}

// ========== 渲染题目 ==========
function renderQuestion() {
  let q, total, displayTitle;

  if (isWrongMode) {
    const item = wrongList[currentIndex];
    q = item.question;
    total = wrongList.length;
    displayTitle = item.chapterTitle;
  } else {
    q = currentChapter.questions[currentIndex];
    total = currentChapter.questions.length;
    displayTitle = currentChapter.title;
  }

  progressText.textContent = `${currentIndex + 1} / ${total}`;
  progressFill.style.width = `${(currentIndex / total) * 100}%`;

  qType.textContent = q.type === 'single' ? '单选题' : '多选题';
  qType.className = 'badge ' + (q.type === 'single' ? 'single' : 'multi');
  qNumber.textContent = isWrongMode
    ? `错题 ${currentIndex + 1} · ${displayTitle}`
    : `第 ${currentIndex + 1} 题`;
  qText.textContent = q.text;

  optionsEl.innerHTML = '';
  q.options.forEach((opt, i) => {
    const div = document.createElement('div');
    div.className = 'option';
    const inputType = q.type === 'single' ? 'radio' : 'checkbox';
    div.innerHTML = `
      <input type="${inputType}" name="opt" id="opt${i}" value="${i}">
      <label for="opt${i}">${opt}</label>
    `;
    div.addEventListener('click', () => {
      if (answered) return;
      const input = div.querySelector('input');
      if (q.type === 'single') {
        document.querySelectorAll('.option').forEach(o => o.classList.remove('selected'));
        input.checked = true;
        div.classList.add('selected');
      } else {
        input.checked = !input.checked;
        div.classList.toggle('selected', input.checked);
      }
      questionStates[currentIndex] = {
        selected: getSelected(),
        answered: false,
        isCorrect: false
      };
    });
    optionsEl.appendChild(div);
  });

  const saved = questionStates[currentIndex];
  feedback.classList.add('hidden');
  feedback.className = 'feedback hidden';
  submitBtn.classList.remove('hidden');
  submitBtn.disabled = false;
  nextBtn.classList.add('hidden');
  answered = false;

  if (saved) {
    saved.selected.forEach(i => {
      const input = optionsEl.querySelector(`#opt${i}`);
      const div = input && input.closest('.option');
      if (input) input.checked = true;
      if (div) div.classList.add('selected');
    });
    if (saved.answered) {
      answered = true;
      const correct = q.answer.slice().sort((a, b) => a - b);
      optionsEl.querySelectorAll('.option').forEach((div, i) => {
        div.classList.add('disabled');
        const input = div.querySelector('input');
        input.disabled = true;
        if (correct.includes(i)) div.classList.add('correct');
        else if (saved.selected.includes(i)) div.classList.add('wrong');
      });
      feedback.classList.remove('hidden');
      if (saved.isCorrect) {
        feedback.className = 'feedback correct';
        feedback.textContent = '✅ 回答正确！';
      } else {
        feedback.className = 'feedback wrong';
        const correctText = correct.map(i => q.options[i].charAt(0)).join('、');
        feedback.innerHTML = `❌ 回答错误。正确答案：${correctText}<br><small>已加入错题本</small>`;
      }
      submitBtn.classList.add('hidden');
      nextBtn.classList.remove('hidden');
      const total = isWrongMode ? wrongList.length : currentChapter.questions.length;
      nextBtn.textContent = currentIndex === total - 1 ? '查看结果' : '下一题';
    }
  }
  prevBtn.disabled = currentIndex === 0;
}

// ========== 工具函数 ==========
function getSelected() {
  const inputs = optionsEl.querySelectorAll('input:checked');
  return Array.from(inputs).map(i => parseInt(i.value)).sort((a, b) => a - b);
}

function arraysEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

// ========== 提交答案 ==========
submitBtn.addEventListener('click', () => {
  if (answered) return;
  const selected = getSelected();
  if (selected.length === 0) {
    alert('请至少选择一个选项');
    return;
  }

  answered = true;
  let q, chapterId, qIndex;

  if (isWrongMode) {
    const item = wrongList[currentIndex];
    q = item.question;
    chapterId = item.chapterId;
    qIndex = item.qIndex;
  } else {
    q = currentChapter.questions[currentIndex];
    chapterId = currentChapter.id;
    qIndex = currentIndex;
  }

  const correct = q.answer.slice().sort((a, b) => a - b);
  const isCorrect = arraysEqual(selected, correct);
  questionStates[currentIndex] = { selected, answered: true, isCorrect };

  if (isCorrect) {
    score++;
    // 如果是错题本复习且答对了，从错题本移除
    if (isWrongMode) {
      removeFromWrongBook(chapterId, qIndex);
    }
  } else {
    // 答错就加入错题本
    addToWrongBook(chapterId, qIndex);
  }

  // 标记选项样式
  const optionDivs = optionsEl.querySelectorAll('.option');
  optionDivs.forEach((div, i) => {
    div.classList.add('disabled');
    const input = div.querySelector('input');
    input.disabled = true;
    if (correct.includes(i)) {
      div.classList.add('correct');
    } else if (selected.includes(i) && !correct.includes(i)) {
      div.classList.add('wrong');
    }
  });

  // 反馈
  feedback.classList.remove('hidden');
  if (isCorrect) {
    feedback.className = 'feedback correct';
    feedback.innerHTML = isWrongMode
      ? '✅ 回答正确！已从错题本移除'
      : '✅ 回答正确！';
  } else {
    feedback.className = 'feedback wrong';
    const correctText = correct.map(i => q.options[i].charAt(0)).join('、');
    feedback.innerHTML = `❌ 回答错误。正确答案：${correctText}<br><small>已加入错题本</small>`;
  }

  submitBtn.classList.add('hidden');
  nextBtn.classList.remove('hidden');

  const total = isWrongMode ? wrongList.length : currentChapter.questions.length;
  nextBtn.textContent = currentIndex === total - 1 ? '查看结果' : '下一题';
});

// ========== 下一题 ==========
nextBtn.addEventListener('click', () => {
  const total = isWrongMode ? wrongList.length : currentChapter.questions.length;
  if (currentIndex < total - 1) {
    currentIndex++;
    renderQuestion();
  } else {
    showResult();
  }
});

// ========== 返回上一题 ==========
prevBtn.addEventListener('click', () => {
  if (currentIndex <= 0) return;
  currentIndex--;
  renderQuestion();
});

// ========== 结果页 ==========
function showResult() {
  const total = isWrongMode ? wrongList.length : currentChapter.questions.length;
  const percent = total === 0 ? 0 : Math.round((score / total) * 100);
  scorePercent.textContent = percent + '%';
  scoreDetail.textContent = isWrongMode
    ? `共复习 ${total} 道错题，答对 ${score} 题`
    : `共 ${total} 题，答对 ${score} 题，正确率 ${percent}%`;
  document.querySelector('.score-circle').style.setProperty('--score', percent + '%');
  showPage(resultPage);
}

// ========== 返回首页（优化：直接返回，无确认弹窗） ==========
document.getElementById('backHome').addEventListener('click', () => {
  showPage(homePage);
  initHome(); // 刷新错题本数量
});

// ========== 结果页按钮 ==========
document.getElementById('retryBtn').addEventListener('click', () => {
  if (isWrongMode) {
    startWrongBook();
  } else {
    const idx = chapters.findIndex(c => c.id === currentChapter.id);
    startChapter(idx);
  }
});

document.getElementById('homeBtn').addEventListener('click', () => {
  showPage(homePage);
  initHome();
});

// ========== 启动 ==========
initHome();
