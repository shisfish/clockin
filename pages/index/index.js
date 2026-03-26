const DEFAULT_TYPES = [
  { name: '学习', icon: '📚' },
  { name: '运动', icon: '🏃' },
  { name: '阅读', icon: '📖' },
  { name: '早睡', icon: '🌙' }
];

const STORAGE_KEY = 'clockInData';
const IMAGE_LIMIT = 3;
const COLOR_CANVAS_ID = 'colorCanvas';
const IMAGE_DIR = `${wx.env.USER_DATA_PATH}/clockin-images`;
const TYPE_COLORS = {
  学习: '#FB923C',
  运动: '#22C55E',
  阅读: '#3B82F6',
  早睡: '#8B5CF6'
};
const ENCOURAGEMENTS = [
  '今天也在稳稳前进，继续保持。',
  '每一次记录，都会把目标拉近一点。',
  '你不是偶尔自律，而是在持续积累。',
  '很好，这次打卡会成为下一次坚持的底气。',
  '进步不一定很大，但今天确实又向前了一步。'
];

function formatDateTime(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

function formatDayKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDayLabel(date) {
  const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${formatDayKey(date)} ${weekday[date.getDay()]}`;
}

function calculateStreak(records) {
  if (!records.length) {
    return 0;
  }

  const uniqueDays = Array.from(
    new Set(
      records.map(function (item) {
        return item.dayKey;
      })
    )
  )
    .sort()
    .reverse();
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  for (let i = 0; i < uniqueDays.length; i += 1) {
    if (formatDayKey(cursor) === uniqueDays[i]) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
}

function getTodayRecords(records) {
  const todayKey = formatDayKey(new Date());
  return records.filter(function (item) {
    return item.dayKey === todayKey;
  });
}

function getTypeSummary(todayRecords, clockTypes) {
  return clockTypes
    .map(function (type) {
      const count = todayRecords.filter(function (item) {
        return item.typeName === type.name;
      }).length;

      return {
        name: type.name,
        icon: type.icon,
        count
      };
    })
    .filter(function (item) {
      return item.count > 0;
    });
}

function getTypeFallbackColor(typeName) {
  return TYPE_COLORS[typeName] || '#EA580C';
}

function getTextColor(hexColor) {
  const value = hexColor.replace('#', '');
  const red = parseInt(value.slice(0, 2), 16);
  const green = parseInt(value.slice(2, 4), 16);
  const blue = parseInt(value.slice(4, 6), 16);
  const brightness = (red * 299 + green * 587 + blue * 114) / 1000;
  return brightness > 160 ? '#3F3A37' : '#FFFFFF';
}

function blendColors(colors) {
  if (!colors.length) {
    return '#F5F5F4';
  }

  let red = 0;
  let green = 0;
  let blue = 0;

  colors.forEach(function (color) {
    const value = color.replace('#', '');
    red += parseInt(value.slice(0, 2), 16);
    green += parseInt(value.slice(2, 4), 16);
    blue += parseInt(value.slice(4, 6), 16);
  });

  red = Math.round(red / colors.length);
  green = Math.round(green / colors.length);
  blue = Math.round(blue / colors.length);

  return `#${[red, green, blue]
    .map(function (value) {
      return value.toString(16).padStart(2, '0');
    })
    .join('')}`;
}

function normalizeRecord(record) {
  const dominantColor = record.dominantColor || getTypeFallbackColor(record.typeName);
  return Object.assign({}, record, {
    images: Array.isArray(record.images) ? record.images : [],
    dominantColor,
    colorText: getTextColor(dominantColor)
  });
}

function buildMosaicDays(records) {
  const grouped = {};
  const palette = [];

  records.forEach(function (record) {
    if (!grouped[record.dayKey]) {
      grouped[record.dayKey] = [];
    }
    const color = record.dominantColor || getTypeFallbackColor(record.typeName);
    grouped[record.dayKey].push(color);
    palette.push(color);
  });

  const actualDays = Object.keys(grouped)
    .sort()
    .slice(-35)
    .map(function (dayKey) {
      const color = blendColors(grouped[dayKey]);
      return {
        dayKey,
        color,
        colorText: getTextColor(color),
        label: dayKey.slice(-2),
        mocked: false
      };
    });

  const fallbackPalette = palette.length
    ? palette
    : ['#60A5FA', '#3B82F6', '#93C5FD', '#22C55E', '#FB923C', '#8B5CF6'];
  const recentTwenty = [];
  const today = new Date();

  for (let index = 19; index >= 0; index -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - index);
    const dayKey = formatDayKey(date);
    const existing = actualDays.find(function (item) {
      return item.dayKey === dayKey;
    });

    if (existing) {
      recentTwenty.push(existing);
      continue;
    }

    const color = fallbackPalette[index % fallbackPalette.length];
    recentTwenty.push({
      dayKey,
      color,
      colorText: getTextColor(color),
      label: dayKey.slice(-2),
      mocked: true
    });
  }

  const recentMap = {};
  recentTwenty.forEach(function (item) {
    recentMap[item.dayKey] = item;
  });

  const calendarDays = [];
  for (let index = 34; index >= 0; index -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - index);
    const dayKey = formatDayKey(date);
    const item = recentMap[dayKey];

    if (item) {
      calendarDays.push(item);
      continue;
    }

    calendarDays.push({
      dayKey,
      color: 'rgba(226, 232, 240, 0.45)',
      colorText: '#94A3B8',
      label: dayKey.slice(-2),
      mocked: false,
      empty: true
    });
  }

  return calendarDays;
}

function isPersistentPath(filePath) {
  return typeof filePath === 'string' && filePath.indexOf(wx.env.USER_DATA_PATH) === 0;
}

function ensureImageDir() {
  const fs = wx.getFileSystemManager();
  return new Promise(function (resolve, reject) {
    fs.access({
      path: IMAGE_DIR,
      success() {
        resolve();
      },
      fail() {
        fs.mkdir({
          dirPath: IMAGE_DIR,
          recursive: true,
          success() {
            resolve();
          },
          fail(error) {
            reject(error);
          }
        });
      }
    });
  });
}

function compressImage(tempPath) {
  return new Promise(function (resolve) {
    wx.compressImage({
      src: tempPath,
      quality: 72,
      success(res) {
        resolve(res.tempFilePath);
      },
      fail() {
        resolve(tempPath);
      }
    });
  });
}

function copyFileToStorage(sourcePath, index) {
  const fs = wx.getFileSystemManager();
  const extensionMatch = /\.(\w+)(?:$|\?)/.exec(sourcePath);
  const extension = extensionMatch ? extensionMatch[1] : 'jpg';
  const targetPath = `${IMAGE_DIR}/${Date.now()}_${Math.floor(Math.random() * 100000)}_${index}.${extension}`;

  return new Promise(function (resolve, reject) {
    fs.copyFile({
      srcPath: sourcePath,
      destPath: targetPath,
      success() {
        resolve(targetPath);
      },
      fail(error) {
        reject(error);
      }
    });
  });
}

function persistImages(imageList) {
  return ensureImageDir().then(function () {
    let chain = Promise.resolve([]);

    imageList.forEach(function (item, index) {
      chain = chain.then(function (savedPaths) {
        if (isPersistentPath(item)) {
          savedPaths.push(item);
          return savedPaths;
        }

        return compressImage(item)
          .then(function (compressedPath) {
            return copyFileToStorage(compressedPath, index);
          })
          .then(function (storedPath) {
            savedPaths.push(storedPath);
            return savedPaths;
          });
      });
    });

    return chain;
  });
}

function removeStoredFiles(filePaths) {
  const fs = wx.getFileSystemManager();
  filePaths.forEach(function (filePath) {
    if (!isPersistentPath(filePath)) {
      return;
    }

    fs.unlink({
      filePath,
      fail() {}
    });
  });
}

Page({
  data: {
    todayLabel: '',
    calendarWeekdays: ['一', '二', '三', '四', '五', '六', '日'],
    selectedType: DEFAULT_TYPES[0],
    note: '',
    imageList: [],
    clockTypes: DEFAULT_TYPES,
    todayRecords: [],
    todayTypeSummary: [],
    mosaicDays: [],
    totalCount: 0,
    todayCount: 0,
    streakCount: 0,
    lastClockInText: '还没有打卡记录',
    isAddTypeDialogVisible: false,
    isClockInModalVisible: false,
    editingRecordId: '',
    formTitle: '快速打卡',
    formSubtitle: '选类型、写内容、配图片，完成一条清晰记录',
    mascotX: 32,
    mascotY: 520,
    mascotFacing: 1,
    mascotMode: 'walk',
    mascotTilt: 0
  },

  onLoad() {
    this.refreshPageData();
    this.initMascot();
  },

  onShow() {
    this.refreshPageData();
  },

  onUnload() {
    this.stopMascotLoop();
  },

  initMascot() {
    const systemInfo = wx.getSystemInfoSync();
    this.stageWidth = systemInfo.windowWidth;
    this.stageHeight = systemInfo.windowHeight;
    this.mascotGroundY = Math.max(420, this.stageHeight - 76);
    this.mascotState = {
      x: Math.max(24, Math.round(this.stageWidth * 0.18)),
      y: this.mascotGroundY,
      vx: 2.2,
      vy: 0,
      facing: 1,
      mode: 'walk',
      tilt: 0,
      side: 'right',
      hangTicks: 0,
      restTicks: 0,
      swing: 0,
      rollSpin: 0,
      targetX: 0,
      targetY: 0,
      nextGroundMode: 'walk',
      actionZone: 'ground',
      wanderTicks: 36 + Math.floor(Math.random() * 24),
      climbDropY: 0,
      isDragging: false,
      dragOffsetX: 0,
      dragOffsetY: 0,
      heldTicks: 0
    };

    this.syncMascot();
    this.startMascotLoop();
  },

  startMascotLoop() {
    this.stopMascotLoop();
    this.mascotTimer = setInterval(() => {
      this.updateMascot();
    }, 50);
  },

  stopMascotLoop() {
    if (this.mascotTimer) {
      clearInterval(this.mascotTimer);
      this.mascotTimer = null;
    }
  },

  syncMascot() {
    if (!this.mascotState) {
      return;
    }

    this.setData({
      mascotX: Math.round(this.mascotState.x),
      mascotY: Math.round(this.mascotState.y),
      mascotFacing: this.mascotState.facing >= 0 ? 1 : -1,
      mascotMode: this.mascotState.mode,
      mascotTilt: this.mascotState.tilt
    });
  },

  updateMascot() {
    if (!this.mascotState) {
      return;
    }

    const state = this.mascotState;
    const leftEdge = 18;
    const rightEdge = this.stageWidth - 30;
    const topHangY = 78;
    const middleLeft = this.stageWidth * 0.22;
    const middleRight = this.stageWidth * 0.78;
    const targetDelta = state.targetX ? state.targetX - state.x : 0;
    const baseSpeed = 2.1;
    state.swing += 0.18;
    state.wanderTicks -= 1;

    if (state.mode === 'drag') {
      state.heldTicks += 1;
      state.tilt = Math.sin(state.swing * 2.8) * 18 + (state.facing > 0 ? 8 : -8);
      this.syncMascot();
      return;
    }

    if (state.mode === 'walk') {
      if (Math.abs(targetDelta) > 12) {
        const targetSpeed = Math.max(-3.6, Math.min(3.6, targetDelta / 20));
        state.vx += (targetSpeed - state.vx) * 0.14;
      } else {
        state.targetX = 0;
        state.vx += ((state.facing > 0 ? baseSpeed : -baseSpeed) - state.vx) * 0.08;
      }

      state.x += state.vx;
      state.facing = state.vx >= 0 ? 1 : -1;
      state.tilt = Math.sin(state.swing) * 6;

      if (state.x <= leftEdge || state.x >= rightEdge) {
        state.side = state.x <= leftEdge ? 'left' : 'right';
        state.x = state.side === 'left' ? leftEdge : rightEdge;
        if (Math.random() < 0.24) {
          state.mode = 'slide';
          state.vx = 0;
          state.vy = 4.2;
          state.tilt = state.side === 'left' ? -24 : 24;
          state.restTicks = 0;
          state.facing = state.side === 'left' ? 1 : -1;
        } else if (Math.random() < 0.72) {
          state.mode = 'climb';
          state.vx = state.side === 'left' ? 2.1 : -2.1;
          state.tilt = state.side === 'left' ? -10 : 10;
          state.facing = state.side === 'left' ? 1 : -1;
          state.climbDropY =
            Math.random() < 0.22
              ? topHangY + 56 + Math.random() * (this.stageHeight * 0.2)
              : 0;
        } else {
          state.facing = state.side === 'left' ? 1 : -1;
          state.vx = state.facing * baseSpeed;
          state.wanderTicks = 28 + Math.floor(Math.random() * 28);
        }
      } else if (
        state.x > middleLeft &&
        state.x < middleRight &&
        Math.random() < 0.015
      ) {
        state.mode = 'inspect';
        state.restTicks = 12;
        state.vx = state.facing > 0 ? baseSpeed : -baseSpeed;
        state.actionZone = 'card';
        state.wanderTicks = 20 + Math.floor(Math.random() * 16);
      } else if (!state.targetX && state.wanderTicks <= 0) {
        const decision = Math.random();
        state.wanderTicks = 32 + Math.floor(Math.random() * 28);

        if (decision < 0.38) {
          state.facing *= -1;
          state.vx = state.facing * baseSpeed;
        } else if (decision < 0.62) {
          state.mode = 'inspect';
          state.restTicks = 10 + Math.floor(Math.random() * 10);
          state.actionZone = 'card';
        } else if (decision < 0.78) {
          state.mode = 'jump';
          state.vx = state.facing * (3.2 + Math.random() * 2);
          state.vy = -7.8 - Math.random() * 1.4;
          state.actionZone = 'ground';
          state.nextGroundMode = Math.random() < 0.35 ? 'inspect' : 'walk';
        } else {
          state.targetX = leftEdge + 8 + Math.random() * (rightEdge - leftEdge - 16);
        }
      }
    } else if (state.mode === 'inspect') {
      state.restTicks -= 1;
      state.tilt = Math.sin(state.swing * 1.2) * 10 + (state.facing > 0 ? 4 : -4);

      if (state.restTicks <= 0) {
        state.mode = 'walk';
        state.actionZone = 'ground';
        if (Math.random() < 0.45) {
          state.facing *= -1;
        }
        state.vx = state.facing * baseSpeed;
        state.wanderTicks = 26 + Math.floor(Math.random() * 24);
      }
    } else if (state.mode === 'climb') {
      state.y -= 4.8;
      state.tilt = state.side === 'left' ? -14 : 14 + Math.sin(state.swing) * 3;
      state.x += ((state.side === 'left' ? leftEdge : rightEdge) - state.x) * 0.3;

      if (state.climbDropY && state.y <= state.climbDropY) {
        state.mode = 'slide';
        state.vy = 5.4;
        state.vx = 0;
        state.tilt = state.side === 'left' ? -28 : 28;
        state.actionZone = 'wall';
        state.climbDropY = 0;
      }

      if (state.y <= topHangY) {
        state.mode = 'hang';
        state.y = topHangY;
        state.hangTicks = 12;
        state.tilt = 0;
        state.actionZone = 'bar';
        state.climbDropY = 0;
      }
    } else if (state.mode === 'slide') {
      state.y += state.vy;
      state.vy = Math.min(9.2, state.vy + 0.35);
      state.tilt = state.side === 'left' ? -28 : 28;
      state.x += ((state.side === 'left' ? leftEdge : rightEdge) - state.x) * 0.4;

      if (state.y >= this.mascotGroundY) {
        state.y = this.mascotGroundY;
        state.mode = 'stumble';
        state.restTicks = 8;
        state.vx = state.side === 'left' ? 1.6 : -1.6;
        state.facing = state.vx >= 0 ? 1 : -1;
        state.tilt = state.side === 'left' ? 20 : -20;
        state.actionZone = 'ground';
        state.climbDropY = 0;
      }
    } else if (state.mode === 'hang') {
      state.hangTicks -= 1;
      state.tilt = Math.sin(state.swing) * 18;

      if (state.hangTicks <= 0) {
        state.mode = 'fall';
        state.vy = 2.8;
        state.vx = state.side === 'left' ? 2.4 : -2.4;
        state.actionZone = 'bar';
      }
    } else if (state.mode === 'fall') {
      state.y += state.vy;
      state.x += state.vx;
      state.vy += 1.2;
      state.tilt += state.vx > 0 ? 5 : -5;
      state.facing = state.vx >= 0 ? 1 : -1;

      if (state.y >= this.mascotGroundY) {
        state.y = this.mascotGroundY;
        if (Math.abs(state.vy) > 10) {
          state.mode = 'roll';
          state.rollSpin = state.vx > 0 ? 22 : -22;
          state.vx = state.vx > 0 ? 4.8 : -4.8;
          state.vy = 0;
          state.actionZone = 'ground';
        } else {
          state.mode = 'stumble';
          state.restTicks = 8;
          state.vx = state.x > this.stageWidth / 2 ? -1.8 : 1.8;
          state.vy = 0;
          state.tilt = state.vx > 0 ? -12 : 12;
          state.actionZone = 'ground';
        }
        state.climbDropY = 0;
      }
    } else if (state.mode === 'roll') {
      state.x += state.vx;
      state.rollSpin *= 0.92;
      state.vx *= 0.9;
      state.tilt += state.rollSpin;
      state.facing = state.vx >= 0 ? 1 : -1;

      if (Math.abs(state.vx) < 0.8) {
        state.mode = state.nextGroundMode === 'inspect' ? 'inspect' : 'walk';
        state.restTicks = state.mode === 'inspect' ? 12 : 0;
        if (state.x < this.stageWidth * 0.28) {
          state.facing = 1;
        } else if (state.x > this.stageWidth * 0.72) {
          state.facing = -1;
        }
        state.vx = state.facing > 0 ? baseSpeed : -baseSpeed;
        state.tilt = 0;
        state.nextGroundMode = 'walk';
        state.actionZone = state.mode === 'inspect' ? 'card' : 'ground';
        state.wanderTicks = 28 + Math.floor(Math.random() * 24);
        state.targetX = 0;
      }
    } else if (state.mode === 'stumble') {
      state.restTicks -= 1;
      state.x += state.vx;
      state.vx *= 0.84;
      state.tilt = Math.sin(state.swing * 2.2) * 16;
      state.facing = state.vx >= 0 ? 1 : -1;

      if (state.restTicks <= 0) {
        state.mode = state.nextGroundMode === 'inspect' ? 'inspect' : 'walk';
        state.restTicks = state.mode === 'inspect' ? 12 : 0;
        state.tilt = 0;
        if (state.x < this.stageWidth * 0.28) {
          state.facing = 1;
        } else if (state.x > this.stageWidth * 0.72) {
          state.facing = -1;
        }
        state.vx = state.facing > 0 ? baseSpeed : -baseSpeed;
        state.nextGroundMode = 'walk';
        state.actionZone = state.mode === 'inspect' ? 'card' : 'ground';
        state.wanderTicks = 30 + Math.floor(Math.random() * 20);
        state.targetX = 0;
      }
    } else if (state.mode === 'jump') {
      state.x += state.vx;
      state.y += state.vy;
      state.vy += 0.98;
      state.vx *= 0.992;
      state.tilt = Math.max(-28, Math.min(28, state.vx * 3 + Math.sin(state.swing) * 4));
      state.facing = state.vx >= 0 ? 1 : -1;

      if (state.actionZone === 'bar' && state.y <= topHangY + 12 && state.x > this.stageWidth * 0.18 && state.x < this.stageWidth * 0.82) {
        state.mode = 'hang';
        state.y = topHangY;
        state.hangTicks = 14;
        state.vx = 0;
        state.vy = 0;
        state.tilt = 0;
        state.climbDropY = 0;
      }

      if (state.y >= this.mascotGroundY) {
        state.y = this.mascotGroundY;
        if (Math.abs(state.vx) > 8) {
          state.mode = 'roll';
          state.rollSpin = state.vx > 0 ? 24 : -24;
          state.vx *= 0.72;
          state.vy = 0;
        } else {
          state.mode = state.nextGroundMode === 'inspect' ? 'inspect' : 'walk';
          state.restTicks = state.mode === 'inspect' ? 14 : 0;
          state.vy = 0;
          if (state.x < this.stageWidth * 0.2) {
            state.facing = 1;
          } else if (state.x > this.stageWidth * 0.8) {
            state.facing = -1;
          }
          state.vx = state.facing > 0 ? 2.6 : -2.6;
          state.tilt = 0;
          state.nextGroundMode = 'walk';
          state.actionZone = state.mode === 'inspect' ? 'card' : 'ground';
          state.wanderTicks = 26 + Math.floor(Math.random() * 24);
          state.targetX = 0;
        }
      }
    }

    state.x = Math.max(leftEdge, Math.min(rightEdge, state.x));
    this.syncMascot();
  },

  onStageTouch(event) {
    if (!event.touches || !event.touches.length || !this.mascotState) {
      return;
    }

    const touch = event.touches[0];
    const state = this.mascotState;
    const dragX = Math.max(18, Math.min(this.stageWidth - 30, touch.clientX - 22));
    const dragY = Math.max(84, Math.min(this.mascotGroundY, touch.clientY - 14));

    if (!state.isDragging) {
      state.dragOffsetX = touch.clientX - state.x;
      state.dragOffsetY = touch.clientY - state.y;
      state.heldTicks = 0;
    }

    state.isDragging = true;
    state.mode = 'drag';
    state.targetX = 0;
    state.targetY = 0;
    state.vx = 0;
    state.vy = 0;
    state.x += (dragX - state.x) * 0.42;
    state.y += (dragY - state.y) * 0.48;
    state.facing = touch.clientX >= state.x ? 1 : -1;
    state.actionZone = dragY < this.stageHeight * 0.42 ? 'air' : 'ground';
    state.climbDropY = 0;

    this.syncMascot();
  },

  onStageTouchEnd() {
    if (!this.mascotState || !this.mascotState.isDragging) {
      return;
    }

    const state = this.mascotState;
    state.isDragging = false;
    state.heldTicks = 0;
    state.targetX = 0;
    state.targetY = 0;

    if (state.y < this.mascotGroundY - 8) {
      state.mode = 'fall';
      state.vx = state.facing > 0 ? 1.8 : -1.8;
      state.vy = 2.4;
      state.tilt = state.facing > 0 ? 10 : -10;
      state.actionZone = 'air';
    } else {
      state.y = this.mascotGroundY;
      state.mode = 'stumble';
      state.vx = state.facing > 0 ? 1.6 : -1.6;
      state.vy = 0;
      state.restTicks = 8;
      state.tilt = state.facing > 0 ? -10 : 10;
      state.actionZone = 'ground';
    }

    this.syncMascot();
  },

  getAllRecords() {
    const rawRecords = wx.getStorageSync(STORAGE_KEY) || [];
    return rawRecords.map(normalizeRecord);
  },

  saveAllRecords(records) {
    wx.setStorageSync(STORAGE_KEY, records);
  },

  refreshPageData(preferredType) {
    const records = this.getAllRecords();
    const customTypes = wx.getStorageSync('customClockTypes') || [];
    const clockTypes = DEFAULT_TYPES.concat(customTypes);
    const sortedHistory = records.slice().sort(function (left, right) {
      return new Date(right.time) - new Date(left.time);
    });
    const todayRecords = getTodayRecords(sortedHistory);
    const currentSelectedType = preferredType || this.data.selectedType;
    const selectedTypeStillExists = currentSelectedType
      ? clockTypes.some(function (item) {
          return item.name === currentSelectedType.name;
        })
      : false;
    const selectedType = selectedTypeStillExists ? currentSelectedType : clockTypes[0];
    const editingRecordId = this.data.editingRecordId;
    const editingRecord = editingRecordId
      ? records.find(function (item) {
          return item.id === editingRecordId;
        })
      : null;

    this.setData({
      todayLabel: getDayLabel(new Date()),
      clockTypes,
      selectedType,
      todayRecords,
      todayTypeSummary: getTypeSummary(todayRecords, clockTypes),
      mosaicDays: buildMosaicDays(sortedHistory),
      totalCount: records.length,
      todayCount: todayRecords.length,
      streakCount: calculateStreak(sortedHistory),
      lastClockInText: sortedHistory.length ? sortedHistory[0].time : '还没有打卡记录',
      editingRecordId: editingRecord ? editingRecord.id : '',
      isClockInModalVisible: editingRecord ? true : this.data.isClockInModalVisible,
      formTitle: editingRecord ? '编辑今日记录' : '快速打卡',
      formSubtitle: editingRecord ? '修改类型、内容或图片，让记录更准确' : '选类型、写内容、配图片，完成一条清晰记录'
    });
  },

  onNoteInput(event) {
    this.setData({
      note: event.detail.value
    });
  },

  selectType(event) {
    const type = event.currentTarget.dataset.type;
    this.setData({
      selectedType: type
    });
  },

  chooseImages() {
    const remaining = IMAGE_LIMIT - this.data.imageList.length;

    if (remaining <= 0) {
      wx.showToast({
        title: '最多上传 3 张图片',
        icon: 'none'
      });
      return;
    }

    wx.chooseMedia({
      count: remaining,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const nextImages = this.data.imageList.concat(
          res.tempFiles.map(function (item) {
            return item.tempFilePath;
          })
        );

        this.setData({
          imageList: nextImages.slice(0, IMAGE_LIMIT)
        });
      }
    });
  },

  removeImage(event) {
    const index = event.currentTarget.dataset.index;
    const nextImages = this.data.imageList.filter(function (_, itemIndex) {
      return itemIndex !== index;
    });

    this.setData({
      imageList: nextImages
    });
  },

  previewImage(event) {
    const current = event.currentTarget.dataset.current;
    wx.previewImage({
      current,
      urls: this.data.imageList
    });
  },

  previewRecordImage(event) {
    const current = event.currentTarget.dataset.current;
    const urls = event.currentTarget.dataset.urls;
    wx.previewImage({
      current,
      urls
    });
  },

  openClockInModal() {
    this.setData({
      isClockInModalVisible: true,
      formTitle: '快速打卡',
      formSubtitle: '选类型、写内容、配图片，完成一条清晰记录'
    });
  },

  closeClockInModal() {
    const resetState = {
      isClockInModalVisible: false,
      note: '',
      imageList: [],
      selectedType: this.data.clockTypes[0] || DEFAULT_TYPES[0]
    };

    if (this.data.editingRecordId) {
      resetState.editingRecordId = '';
      resetState.formTitle = '快速打卡';
      resetState.formSubtitle = '选类型、写内容、配图片，完成一条清晰记录';
    }

    this.setData(resetState);
  },

  noop() {},

  showRecordMenu(event) {
    const recordId = event.currentTarget.dataset.id;
    wx.showActionSheet({
      itemList: ['编辑', '删除'],
      itemColor: '#1E3A8A',
      success: (res) => {
        if (res.tapIndex === 0) {
          this.editRecordById(recordId);
          return;
        }

        if (res.tapIndex === 1) {
          this.deleteRecordById(recordId);
        }
      }
    });
  },

  editRecordById(recordId) {
    const record = this.data.todayRecords.find(function (item) {
      return item.id === recordId;
    });

    if (!record) {
      return;
    }

    const selectedType =
      this.data.clockTypes.find(function (item) {
        return item.name === record.typeName;
      }) || this.data.selectedType;

    this.setData({
      isClockInModalVisible: true,
      editingRecordId: record.id,
      selectedType,
      note: record.note || '',
      imageList: (record.images || []).slice(),
      formTitle: '编辑今日记录',
      formSubtitle: '修改类型、内容或图片，让记录更准确'
    });
  },

  startEditRecord(event) {
    this.editRecordById(event.currentTarget.dataset.id);
  },

  cancelEditing() {
    this.setData({
      isClockInModalVisible: false,
      editingRecordId: '',
      selectedType: this.data.clockTypes[0] || DEFAULT_TYPES[0],
      note: '',
      imageList: [],
      formTitle: '快速打卡',
      formSubtitle: '选类型、写内容、配图片，完成一条清晰记录'
    });
  },

  deleteRecordById(recordId) {
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条打卡记录吗？',
      success: (res) => {
        if (!res.confirm) {
          return;
        }

        const records = this.getAllRecords();
        const targetRecord = records.find(function (item) {
          return item.id === recordId;
        });
        const filteredRecords = records.filter(function (item) {
          return item.id !== recordId;
        });

        this.saveAllRecords(filteredRecords);
        if (targetRecord) {
          removeStoredFiles(targetRecord.images || []);
        }
        this.refreshPageData();

        wx.showToast({
          title: '已删除',
          icon: 'success'
        });
      }
    });
  },

  deleteRecord(event) {
    this.deleteRecordById(event.currentTarget.dataset.id);
  },

  extractDominantColor(imagePath, typeName) {
    const fallbackColor = getTypeFallbackColor(typeName);

    return new Promise((resolve) => {
      const context = wx.createCanvasContext(COLOR_CANVAS_ID, this);

      context.clearRect(0, 0, 24, 24);
      context.drawImage(imagePath, 0, 0, 24, 24);
      context.draw(false, () => {
        wx.canvasGetImageData(
          {
            canvasId: COLOR_CANVAS_ID,
            x: 0,
            y: 0,
            width: 24,
            height: 24,
            success: (res) => {
              const buckets = {};
              const pixels = res.data || [];

              for (let index = 0; index < pixels.length; index += 16) {
                const red = pixels[index];
                const green = pixels[index + 1];
                const blue = pixels[index + 2];
                const alpha = pixels[index + 3];

                if (alpha < 120) {
                  continue;
                }

                const bucketRed = Math.round(red / 32) * 32;
                const bucketGreen = Math.round(green / 32) * 32;
                const bucketBlue = Math.round(blue / 32) * 32;
                const bucketKey = `${bucketRed}-${bucketGreen}-${bucketBlue}`;

                if (!buckets[bucketKey]) {
                  buckets[bucketKey] = { count: 0, red: 0, green: 0, blue: 0 };
                }

                buckets[bucketKey].count += 1;
                buckets[bucketKey].red += red;
                buckets[bucketKey].green += green;
                buckets[bucketKey].blue += blue;
              }

              const bucketList = Object.keys(buckets).map(function (key) {
                return buckets[key];
              });

              if (!bucketList.length) {
                resolve(fallbackColor);
                return;
              }

              bucketList.sort(function (left, right) {
                return right.count - left.count;
              });

              const dominant = bucketList[0];
              const count = dominant.count || 1;
              const red = Math.round(dominant.red / count);
              const green = Math.round(dominant.green / count);
              const blue = Math.round(dominant.blue / count);
              const hex = `#${[red, green, blue]
                .map(function (value) {
                  return value.toString(16).padStart(2, '0');
                })
                .join('')}`;

              resolve(hex);
            },
            fail: function () {
              resolve(fallbackColor);
            }
          },
          this
        );
      });
    });
  },

  buildRecordPayload(oldRecord, savedImages) {
    const now = new Date();
    const selectedType = this.data.selectedType || DEFAULT_TYPES[0];

    return {
      id: oldRecord ? oldRecord.id : String(now.getTime()),
      typeName: selectedType.name,
      icon: selectedType.icon,
      note: this.data.note.trim(),
      images: savedImages,
      dayKey: oldRecord ? oldRecord.dayKey : formatDayKey(now),
      time: oldRecord ? oldRecord.time : formatDateTime(now),
      dominantColor: oldRecord ? oldRecord.dominantColor : getTypeFallbackColor(selectedType.name)
    };
  },

  submitSuccess(record, isEditing) {
    this.setData({
      isClockInModalVisible: false,
      editingRecordId: '',
      note: '',
      imageList: [],
      formTitle: '快速打卡',
      formSubtitle: '选类型、写内容、配图片，完成一条清晰记录'
    });
    this.refreshPageData({
      name: record.typeName,
      icon: record.icon
    });

    if (isEditing) {
      wx.showToast({
        title: '修改已保存',
        icon: 'success'
      });
      return;
    }

    wx.showModal({
      title: '打卡成功',
      content: `${record.icon} ${record.typeName} 已记录。\n${ENCOURAGEMENTS[Math.floor(Math.random() * ENCOURAGEMENTS.length)]}`,
      showCancel: false,
      confirmText: '继续加油',
      confirmColor: '#EA580C'
    });
  },

  clockIn() {
    const isEditing = Boolean(this.data.editingRecordId);
    const records = this.getAllRecords();
    const oldRecord = isEditing
      ? records.find((item) => item.id === this.data.editingRecordId)
      : null;

    if (!this.data.note.trim() && !this.data.imageList.length) {
      wx.showToast({
        title: '至少填写内容或上传图片',
        icon: 'none'
      });
      return;
    }

    if (isEditing && !oldRecord) {
      wx.showToast({
        title: '这条记录不存在了',
        icon: 'none'
      });
      this.cancelEditing();
      this.refreshPageData();
      return;
    }

    persistImages(this.data.imageList)
      .then((savedImages) => {
        const payload = this.buildRecordPayload(oldRecord, savedImages);
        const previewImage = savedImages[0];

        if (!previewImage) {
          payload.dominantColor = getTypeFallbackColor(payload.typeName);
          return payload;
        }

        return this.extractDominantColor(previewImage, payload.typeName).then(function (dominantColor) {
          payload.dominantColor = dominantColor;
          return payload;
        });
      })
      .then((payload) => {
        let nextRecords = [];

        if (isEditing) {
          nextRecords = records.map(function (item) {
            return item.id === payload.id ? normalizeRecord(payload) : item;
          });

          const removedImages = (oldRecord.images || []).filter(function (filePath) {
            return payload.images.indexOf(filePath) === -1;
          });
          removeStoredFiles(removedImages);
        } else {
          nextRecords = records.concat(normalizeRecord(payload));
        }

        this.saveAllRecords(nextRecords);
        this.submitSuccess(normalizeRecord(payload), isEditing);
      })
      .catch(() => {
        wx.showToast({
          title: '图片处理失败，请重试',
          icon: 'none'
        });
      });
  },

  showAddTypeDialog() {
    this.setData({
      isAddTypeDialogVisible: true
    });
  },

  hideAddTypeDialog() {
    this.setData({
      isAddTypeDialogVisible: false
    });
  },

  onConfirmAddType(event) {
    const detail = event.detail;
    const nextName = detail.name.trim();
    const exists = this.data.clockTypes.some(function (item) {
      return item.name === nextName;
    });

    if (exists) {
      wx.showToast({
        title: '这个类型已经存在',
        icon: 'none'
      });
      return;
    }

    const customTypes = wx.getStorageSync('customClockTypes') || [];
    if (customTypes.length >= 12) {
      wx.showToast({
        title: '自定义类型最多 12 个',
        icon: 'none'
      });
      return;
    }

    customTypes.push({
      name: nextName,
      icon: detail.icon
    });
    wx.setStorageSync('customClockTypes', customTypes);

    this.setData({
      isAddTypeDialogVisible: false
    });
    this.refreshPageData({
      name: nextName,
      icon: detail.icon
    });

    wx.showToast({
      title: '已添加新类型',
      icon: 'success'
    });
  }
});
