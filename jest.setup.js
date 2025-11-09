// Mock WebSocket for tests
global.WebSocket = class WebSocket {
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    setTimeout(() => {
      this.readyState = 1;
      if (this.onopen) this.onopen();
    }, 0);
  }
  send(data) {}
  close() {
    this.readyState = 3;
    if (this.onclose) this.onclose();
  }
};

