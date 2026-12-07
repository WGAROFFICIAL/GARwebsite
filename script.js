document.querySelectorAll('.nav-links a').forEach(a=>a.addEventListener('click',()=>document.querySelector('.nav-links')?.classList.remove('open')));

// Staff avatars: load fresh Roblox headshots in the visitor's browser.
// 1) Roblox (through the roproxy.com mirror, which browsers are allowed to read)
// 2) a saved copy in avatars/<name>.png, if the GitHub Action made one
// 3) the member's initials
(function () {
  var imgs = Array.prototype.slice.call(document.querySelectorAll('img.staff-avatar')).filter(function (i) { return !i.dataset.custom; });
  if (!imgs.length) return;

  function initials(img) {
    if (img.dataset.fallback) return;
    img.dataset.fallback = '1';
    var name = img.dataset.roblox || '?';
    var box = document.createElement('span');
    box.className = 'staff-avatar-fallback';
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', img.alt || name);
    box.textContent = name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase();
    img.replaceWith(box);
  }
  function localCopy(img) {
    if (img.dataset.triedLocal) { initials(img); return; }
    img.dataset.triedLocal = '1';
    img.src = 'avatars/' + (img.dataset.roblox || '').toLowerCase() + '.png';
  }
  imgs.forEach(function (img) {
    img.addEventListener('error', function () { localCopy(img); });
  });

  function json(url, options) {
    return fetch(url, options).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }

  // Members without a known ID: look the ID up from the username first.
  var unknown = imgs.filter(function (i) { return !i.dataset.userid; }).map(function (i) { return i.dataset.roblox; });
  var lookup = unknown.length
    ? json('https://users.roproxy.com/v1/usernames/users', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usernames: unknown, excludeBannedUsers: false })
      }).then(function (res) {
        (res.data || []).forEach(function (u) {
          imgs.forEach(function (i) {
            if ((i.dataset.roblox || '').toLowerCase() === String(u.requestedUsername).toLowerCase()) i.dataset.userid = u.id;
          });
        });
      }).catch(function () {})
    : Promise.resolve();

  lookup.then(function () {
    var ids = imgs.map(function (i) { return i.dataset.userid; }).filter(Boolean);
    if (!ids.length) throw new Error('no ids');
    return json('https://thumbnails.roproxy.com/v1/users/avatar-headshot?userIds=' + ids.join(',') + '&size=150x150&format=Png&isCircular=false');
  }).then(function (res) {
    var byId = {};
    (res.data || []).forEach(function (t) { if (t.state === 'Completed' && t.imageUrl) byId[t.targetId] = t.imageUrl; });
    imgs.forEach(function (img) {
      var url = byId[img.dataset.userid];
      if (url) img.src = url;
      else if (!img.getAttribute('src')) localCopy(img);
    });
  }).catch(function () {
    // Live refresh blocked: keep the picture already on the page, or try the saved copy.
    imgs.forEach(function (img) { if (!img.getAttribute('src')) localCopy(img); });
  });
})();
