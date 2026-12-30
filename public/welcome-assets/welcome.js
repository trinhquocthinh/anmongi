(function () {
  function getUtf8ByteLength(str) {
    return encodeURIComponent(str).replace(/%[0-9A-Fa-f]{2}/g, 'x').length;
  }

  function isSafePath(str) {
    if (!str || str.charAt(0) !== '/') return false;
    if (str.length > 1 && (str.charAt(1) === '/' || str.charAt(1) === '\\')) {
      return false;
    }
    if (/[\x00-\x1f\x7f]/.test(str)) return false;
    return true;
  }

  function resolveReturnTo(pathname, search) {
    var raw = (pathname || '') + (search || '');
    if (raw === '' || raw === '/') return '/today';
    // Mở thẳng file trang chào: quay lại chính nó thì đăng nhập xong trông như chưa bấm.
    if (pathname === '/welcome.html') return '/today';
    try {
      var decoded = decodeURI(raw);
      if (isSafePath(raw) && getUtf8ByteLength(raw) <= 700) return raw;
      // Chữ có dấu phình gấp ba khi mã hóa %, nên thử bản đã giải mã trước khi bỏ.
      // Máy chủ chỉ mã hóa lại khi có ký tự ngoài Latin-1; chỉ có "à", "ê" thì chữ sẽ hỏng.
      if (
        /[^\x00-\xff]/.test(decoded) &&
        encodeURI(decoded) === raw &&
        isSafePath(decoded) &&
        getUtf8ByteLength(decoded) <= 700
      ) {
        return decoded;
      }
    } catch (e) {
      return '/today';
    }
    return '/today';
  }

  function updateAuthLinks() {
    var returnTo = resolveReturnTo(
      window.location.pathname,
      window.location.search
    );
    var encoded = encodeURIComponent(returnTo);
    var links = document.querySelectorAll('a[href^="/api/auth/start?"]');
    for (var i = 0; i < links.length; i++) {
      var href = links[i].getAttribute('href') || '';
      var match = /[?&]method=(google|managed)(?:&|$)/.exec(href);
      if (match) {
        links[i].setAttribute(
          'href',
          '/api/auth/start?method=' + match[1] + '&returnTo=' + encoded
        );
      }
    }
  }

  updateAuthLinks();

  var slides = [
    {
      step: '01 / 04',
      img: '/welcome-assets/bemainoi-4-nau-an.webp',
      alt: 'Bé Mái Ngói chibi đứng nấu nồi đất kho tộ',
      title: 'Nghĩ món hợp cả nhà từ những gì tủ đang có',
      sub: 'Gợi ý rõ lý do theo khẩu vị từng người — check-in sau nấu chỉ vài chạm trong 10 giây.',
      fc1: { tone: 'warn', icon: '🍅', label: 'Cần dùng sớm', title: 'Cà chua bi · Ngăn mát' },
      fc2: { tone: 'success', icon: '🍲', label: 'Hợp cả nhà', title: 'Cá lóc kho tộ · 4 phần' }
    },
    {
      step: '02 / 04',
      img: '/welcome-assets/bemainoi-1-cam-gio.webp',
      alt: 'Bé Mái Ngói chibi cầm giỏ rau củ tươi',
      title: 'Nhớ giùm đồ sắp cần dùng, liếc mắt ≤ 5 giây',
      sub: 'Biết ngay món nào cần rã đông hay giải cứu sớm — không bắt nhập gram hay giá tiền.',
      fc1: { tone: 'warn', icon: '🥬', label: 'Mốc kiểm tra', title: 'Cải thìa · Ngăn mát' },
      fc2: { tone: 'info', icon: '❄️', label: 'Nhắc rã đông', title: 'Cá lóc · Ngăn đông' }
    },
    {
      step: '03 / 04',
      img: '/welcome-assets/bemainoi-3-day-xe.webp',
      alt: 'Bé Mái Ngói chibi đẩy xe đi chợ siêu thị',
      title: 'Đi chợ mất sóng vẫn tick, về nhà cất tủ 1 chạm',
      sub: 'Gom sẵn theo 5 khu quầy — dưới hầm siêu thị không 4G vẫn lưu máy và tự đồng bộ.',
      fc1: { tone: 'info', icon: '🛒', label: 'Ngoại tuyến', title: '5 khu quầy đi chợ' },
      fc2: { tone: 'success', icon: '✨', label: '1 chạm', title: 'Cất tất cả vào Tủ lạnh' }
    },
    {
      step: '04 / 04',
      img: '/welcome-assets/bemainoi-2-di-cho.webp',
      alt: 'Bé Mái Ngói chibi đi chợ xách giỏ rau tươi',
      title: 'Thấy đồ tươi ngoài chợ? Đổi món ngay trong 15 giây',
      sub: 'Chạm chọn theo nhóm nguyên liệu tươi — danh sách mua tự cập nhật mà vẫn giữ đồ đã mua.',
      fc1: { tone: 'success', icon: '⚡', label: 'Đổi món tại chợ', title: '2 chạm · Chữ lớn dễ đọc' },
      fc2: { tone: 'warn', icon: '🥕', label: 'Linh hoạt', title: '1–7 món không gắn ngày cứng' }
    }
  ];

  var idx = 0;
  var timer = null;
  var buttons = document.querySelectorAll('.pose-btn');
  var frameEl = document.getElementById('mascot-frame');
  var imgEl = document.getElementById('mascot-img');
  var stepEl = document.getElementById('step-counter');
  var capEl = document.getElementById('story-caption');
  var titleEl = document.getElementById('story-title');
  var subEl = document.getElementById('story-sub');
  var f1 = document.getElementById('float-1');
  var f2 = document.getElementById('float-2');
  if (!frameEl || !imgEl) return;

  function applyCard(prefix, data) {
    var icon = document.getElementById(prefix + '-icon');
    var label = document.getElementById(prefix + '-label');
    var title = document.getElementById(prefix + '-title');
    if (!icon || !label || !title) return;
    icon.className = 'fc-icon ' + data.tone;
    icon.textContent = data.icon;
    label.className = 'fc-label ' + data.tone;
    label.textContent = data.label;
    title.textContent = data.title;
  }

  function goTo(nextIdx) {
    idx = nextIdx;
    var s = slides[idx];
    buttons.forEach(function (b, i) {
      var active = i === idx;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    frameEl.classList.add('switching');
    capEl.classList.add('switching');
    f1.classList.add('switching');
    f2.classList.add('switching');

    window.setTimeout(function () {
      stepEl.textContent = s.step;
      imgEl.src = s.img;
      imgEl.alt = s.alt;
      titleEl.textContent = s.title;
      subEl.textContent = s.sub;
      applyCard('fc1', s.fc1);
      applyCard('fc2', s.fc2);
      frameEl.classList.remove('switching');
      capEl.classList.remove('switching');
      f1.classList.remove('switching');
      f2.classList.remove('switching');
    }, 160);
  }

  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      goTo(Number(btn.getAttribute('data-slide')));
      restart();
    });
  });

  function restart() {
    window.clearInterval(timer);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    timer = window.setInterval(function () {
      goTo((idx + 1) % slides.length);
    }, 5000);
  }

  restart();
})();
