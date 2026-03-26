App({
  onLaunch() {
    this.initStorage();
  },

  initStorage() {
    const clockInData = wx.getStorageSync('clockInData');
    const customClockTypes = wx.getStorageSync('customClockTypes');

    if (!Array.isArray(clockInData)) {
      wx.setStorageSync('clockInData', []);
    }

    if (!Array.isArray(customClockTypes)) {
      wx.setStorageSync('customClockTypes', []);
    }
  }
});
