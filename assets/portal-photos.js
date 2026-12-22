/* HMP client portal: photos for each service. The same uploader is used on Home (inside the photos step) and at the
   top of Your business, so there is one place to change it. Needs portal.js. Styles: portal-photos.css.

   The services still missing a photo, each with its own "Add photos" button. Photos upload as soon as they are picked.
   "Send my photos" hands them to our team: the services tick off and a ClickUp task is made. What they uploaded stays
   if they leave and come back, on either page, and is sent for them if they forget to press Send.

   HMP.photoUploads(services, onSent) -> element. onSent(message) runs once they are sent; the page redraws itself. */
(function () {
  'use strict';
  var H = window.HMP, el = H.el;
  var PHOTOS = 'https://ofrfuxsjaijetceldrmv.supabase.co/functions/v1/portal-photos';
  function text(v) { return typeof v === 'string' ? v.trim() : ''; }
  var MAX_PHOTO = 25 * 1024 * 1024, pics = [];
  var PHOTO_ERR = {
    file_type: 'That file isn’t a photo we can use. Try a JPG, PNG or HEIC.',
    file_too_large: 'That photo is over 25 MB. Try a smaller copy.',
    too_many_files: 'That’s a lot of photos at once. Send these first, then add more.'
  };
  function photoCall(body) {
    return H.timed(PHOTOS + '?k=' + encodeURIComponent(H.code), body
      ? { method: 'POST', cache: 'no-store', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { method: 'GET', cache: 'no-store', referrerPolicy: 'no-referrer' })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (j) {
          if (!res.ok) { throw new Error(j && j.error || 'failed'); }
          return j;
        });
      });
  }
  // A preview comes from this device or from our own private storage, nowhere else.
  function photoUrl(u) {
    return typeof u === 'string' && (u.indexOf('blob:') === 0 || u.indexOf(PHOTOS.replace(/functions.*$/, 'storage/v1/object/sign/')) === 0) ? u : '';
  }

  function uploads(want, onSent) {
    var rows = want.map(function (service) { return { service: service, list: el('ul', { class: 'thumbs' }) }; });
    var send = el('button', { type: 'button', class: 'btn' }, 'Send my photos');
    var status = el('p', { class: 'small-text', role: 'status' }), err = el('p', { class: 'step-err', role: 'alert', hidden: '' });
    var sending = false;

    function draw() {
      rows.forEach(function (row) {
        var mine = pics.filter(function (p) { return p.service === row.service; });
        row.list.hidden = !mine.length;
        row.list.replaceChildren.apply(row.list, mine.map(function (p) {
          var url = photoUrl(p.url), pic = url ? el('img', { src: url, alt: '' }) : el('span', { class: 'ph', 'aria-hidden': 'true' }, 'Photo');
          if (url) { pic.addEventListener('error', function () { pic.replaceWith(el('span', { class: 'ph', 'aria-hidden': 'true' }, 'Photo')); }); }
          var x = el('button', { type: 'button', class: 'thumb-x', 'aria-label': 'Remove ' + p.name + ' from ' + row.service }, 'Remove');
          x.disabled = sending || p.state === 'up';
          x.addEventListener('click', function () {
            pics.splice(pics.indexOf(p), 1);
            if (p.id) { photoCall({ action: 'remove', id: p.id }).catch(function () { /* it was never sent */ }); }
            draw();
          });
          return el('li', { class: p.state === 'bad' ? 'bad' : null }, [pic,
            el('span', { class: 'small-text' }, p.state === 'up' ? 'Uploading…' : (p.state === 'bad' ? p.err : p.name)), x]);
        }));
      });
      var up = pics.filter(function (p) { return p.state === 'up'; }).length, ready = pics.filter(function (p) { return p.state === 'ok'; }).length;
      send.hidden = !(ready || up);
      send.disabled = sending || up > 0 || !ready;
      send.textContent = sending ? 'Sending…' : 'Send my photos';
      status.textContent = up ? 'Uploading ' + up + (up === 1 ? ' photo…' : ' photos…') : (ready ? ready + (ready === 1 ? ' photo' : ' photos') + ' ready to send.' : '');
    }

    function add(service, file) {
      var p = { service: service, name: file.name || 'photo', state: 'up', url: '', id: '', err: '' };
      pics.push(p);
      if (/^image\/(jpe?g|png|webp)$/.test(file.type || '') && window.URL && URL.createObjectURL) { p.url = URL.createObjectURL(file); }
      function bad(code) { p.state = 'bad'; p.err = PHOTO_ERR[code] || 'That didn’t upload. Remove it and try again.'; draw(); }
      if (file.size > MAX_PHOTO) { bad('file_too_large'); return; }
      photoCall({ action: 'upload_url', service: service, name: p.name, size: file.size, type: file.type || '' }).then(function (j) {
        p.id = j.id;
        return fetch(j.upload_url, { method: 'PUT', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file });
      }).then(function (res) {
        if (!res.ok) { throw new Error('failed'); }
        p.state = 'ok'; draw();
      }).catch(function (e) { bad(e && e.message); });
    }

    send.addEventListener('click', function () {
      sending = true; err.hidden = true; draw();
      photoCall({ action: 'send' }).then(function (j) {
        pics = [];
        onSent('Thank you! We got your ' + (j.photos === 1 ? 'photo' : j.photos + ' photos') + '. Our team will add ' + (j.photos === 1 ? 'it' : 'them') + ' to your website.');
      }).catch(function () {
        sending = false;
        err.textContent = 'Your photos didn’t send. Check your connection and try again. They’re still here.';
        err.hidden = false; draw();
      });
    });

    draw();
    // Photos uploaded earlier, from this device or another one.
    photoCall().then(function (j) {
      (Array.isArray(j.photos) ? j.photos : []).forEach(function (f) {
        if (f && want.indexOf(f.service) > -1 && !pics.some(function (p) { return p.id === f.id; })) {
          pics.push({ service: f.service, name: text(f.name) || 'photo', state: 'ok', url: f.url, id: f.id, err: '' });
        }
      });
      draw();
    }).catch(function () { /* adding new ones still works */ });

    return el('div', { class: 'uploads' }, [
      el('ul', { class: 'svc' }, rows.map(function (row) {
        var pick = el('input', { type: 'file', accept: 'image/*', multiple: '', hidden: '', tabindex: '-1', 'aria-label': 'Photos for ' + row.service });
        var btn = el('button', { type: 'button', class: 'add-photo', 'aria-label': 'Add photos for ' + row.service }, 'Add photos');
        btn.addEventListener('click', function () { pick.click(); });
        pick.addEventListener('change', function () {
          Array.prototype.slice.call(pick.files || []).forEach(function (f) { add(row.service, f); });
          pick.value = ''; draw();
        });
        return el('li', null, [el('span', { class: 'box sm', 'aria-hidden': 'true' }), el('div', { class: 'up-row' }, [el('span', null, [el('span', { class: 'sr' }, 'To do: '), row.service]), btn, pick, row.list])]);
      })),
      send, status, err
    ]);
  }

  H.photoUploads = uploads;
})();
