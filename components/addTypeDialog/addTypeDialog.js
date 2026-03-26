const AVAILABLE_ICONS = ['📚', '🏃', '📖', '🌙', '🎯', '💪', '🧘', '💼', '🎨', '🎵', '📝', '🍵'];

Component({
  properties: {
    visible: {
      type: Boolean,
      value: false
    }
  },

  data: {
    typeName: '',
    selectedIcon: '',
    availableIcons: AVAILABLE_ICONS
  },

  methods: {
    noop() {},

    onOverlayTap() {
      this.resetForm();
      this.triggerEvent('cancel');
    },

    onTypeNameInput(event) {
      this.setData({
        typeName: event.detail.value
      });
    },

    selectIcon(event) {
      this.setData({
        selectedIcon: event.currentTarget.dataset.icon
      });
    },

    cancel() {
      this.resetForm();
      this.triggerEvent('cancel');
    },

    confirm() {
      const typeName = this.data.typeName.trim();
      const { selectedIcon } = this.data;

      if (!typeName) {
        wx.showToast({
          title: '请输入类型名称',
          icon: 'none'
        });
        return;
      }

      if (!selectedIcon) {
        wx.showToast({
          title: '请选择一个图标',
          icon: 'none'
        });
        return;
      }

      this.triggerEvent('confirm', {
        name: typeName,
        icon: selectedIcon
      });
      this.resetForm();
    },

    resetForm() {
      this.setData({
        typeName: '',
        selectedIcon: ''
      });
    }
  }
});
