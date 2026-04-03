// Berlin Wimmelbild – Bestellmanagement System
(function () {
  'use strict';

  // ============================================================
  // DATA LAYER – localStorage persistence
  // ============================================================
  var STORAGE_KEYS = {
    orders: 'bw_orders',
    tickets: 'bw_tickets',
    nextOrderId: 'bw_next_order_id',
    nextTicketId: 'bw_next_ticket_id'
  };

  function loadData(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveData(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
  }

  function getOrders() {
    return loadData(STORAGE_KEYS.orders) || [];
  }

  function saveOrders(orders) {
    saveData(STORAGE_KEYS.orders, orders);
  }

  function getTickets() {
    return loadData(STORAGE_KEYS.tickets) || [];
  }

  function saveTickets(tickets) {
    saveData(STORAGE_KEYS.tickets, tickets);
  }

  function generateOrderId() {
    var next = loadData(STORAGE_KEYS.nextOrderId) || 1001;
    saveData(STORAGE_KEYS.nextOrderId, next + 1);
    return 'ORD-' + String(next).padStart(6, '0');
  }

  function generateTicketId() {
    var next = loadData(STORAGE_KEYS.nextTicketId) || 1001;
    saveData(STORAGE_KEYS.nextTicketId, next + 1);
    return 'TK-' + String(next).padStart(6, '0');
  }

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function nowStr() {
    return new Date().toISOString().slice(0, 16).replace('T', ' ');
  }

  // ============================================================
  // ORDER STATUS DEFINITIONS
  // ============================================================
  var ORDER_STATUSES = {
    NEU: { label: 'Neu', color: '#3b82f6' },
    IN_BEARBEITUNG: { label: 'In Bearbeitung', color: '#f59e0b' },
    VERSANDT: { label: 'Versandt', color: '#8b5cf6' },
    GELIEFERT: { label: 'Geliefert', color: '#10b981' },
    STORNIERT: { label: 'Storniert', color: '#ef4444' }
  };

  var TICKET_CATEGORIES = ['REKLAMATION', 'FRAGE', 'FEEDBACK', 'RETOURE', 'SONSTIGES'];
  var TICKET_PRIORITIES = { HOCH: '#ef4444', MITTEL: '#f59e0b', NIEDRIG: '#10b981' };
  var TICKET_STATUSES = ['OFFEN', 'IN_BEARBEITUNG', 'GELOEST', 'ESKALIERT'];
  var CARRIERS = ['DHL', 'DPD', 'Hermes', 'GLS', 'UPS'];
  var PRODUCTS = [
    { name: 'Berlin Wimmelbild Poster', price: 29 },
    { name: 'Berlin Wimmelbild Poster + Rahmen', price: 59 }
  ];

  // ============================================================
  // STATE
  // ============================================================
  var currentView = 'dashboard';
  var currentOrderFilter = 'ALLE';
  var currentTicketFilter = 'ALLE';

  // ============================================================
  // NAVIGATION
  // ============================================================
  function initNavigation() {
    document.querySelectorAll('.oms-nav__link').forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        var view = this.getAttribute('data-view');
        switchView(view);
      });
    });
  }

  function switchView(view) {
    currentView = view;

    document.querySelectorAll('.oms-nav__link').forEach(function (l) {
      l.classList.toggle('oms-nav__link--active', l.getAttribute('data-view') === view);
    });

    document.querySelectorAll('.oms-view').forEach(function (v) {
      v.classList.toggle('oms-view--active', v.id === 'view-' + view);
    });

    if (view === 'dashboard') renderDashboard();
    else if (view === 'bestellungen') renderOrders();
    else if (view === 'tickets') renderTickets();
    else if (view === 'versand') renderShipping();
    else if (view === 'kommunikation') renderCommunication();
  }

  // ============================================================
  // DASHBOARD
  // ============================================================
  function renderDashboard() {
    var orders = getOrders();
    var tickets = getTickets();

    var statusCounts = { NEU: 0, IN_BEARBEITUNG: 0, VERSANDT: 0, GELIEFERT: 0, STORNIERT: 0 };
    orders.forEach(function (o) { statusCounts[o.status] = (statusCounts[o.status] || 0) + 1; });

    var openOrders = orders.filter(function (o) { return o.status !== 'GELIEFERT' && o.status !== 'STORNIERT'; }).length;
    var totalRevenue = orders.filter(function (o) { return o.status !== 'STORNIERT'; })
      .reduce(function (sum, o) { return sum + o.total; }, 0);
    var reklamationen = tickets.filter(function (t) { return t.kategorie === 'REKLAMATION'; }).length;
    var reklaQuote = orders.length > 0 ? ((reklamationen / orders.length) * 100).toFixed(1) : '0.0';

    var openTickets = tickets.filter(function (t) { return t.status === 'OFFEN' || t.status === 'IN_BEARBEITUNG'; });
    var highPrio = openTickets.filter(function (t) { return t.prioritaet === 'HOCH'; }).length;
    var midPrio = openTickets.filter(function (t) { return t.prioritaet === 'MITTEL'; }).length;
    var lowPrio = openTickets.filter(function (t) { return t.prioritaet === 'NIEDRIG'; }).length;

    // KPI Cards
    document.getElementById('kpi-open-orders').textContent = openOrders;
    document.getElementById('kpi-revenue').textContent = totalRevenue.toFixed(2) + ' \u20AC';
    document.getElementById('kpi-open-tickets').textContent = openTickets.length;
    document.getElementById('kpi-rekla-quote').textContent = reklaQuote + '%';

    // Status breakdown
    var breakdownEl = document.getElementById('status-breakdown');
    breakdownEl.innerHTML = '';
    Object.keys(ORDER_STATUSES).forEach(function (key) {
      var row = document.createElement('div');
      row.className = 'oms-stat-row';
      row.innerHTML = '<span class="oms-stat-row__dot" style="background:' + ORDER_STATUSES[key].color + '"></span>' +
        '<span class="oms-stat-row__label">' + ORDER_STATUSES[key].label + '</span>' +
        '<span class="oms-stat-row__value">' + (statusCounts[key] || 0) + '</span>';
      breakdownEl.appendChild(row);
    });

    // Ticket priority breakdown
    var ticketBreakdownEl = document.getElementById('ticket-breakdown');
    ticketBreakdownEl.innerHTML = '';
    [
      { label: 'Hoch', count: highPrio, color: TICKET_PRIORITIES.HOCH },
      { label: 'Mittel', count: midPrio, color: TICKET_PRIORITIES.MITTEL },
      { label: 'Niedrig', count: lowPrio, color: TICKET_PRIORITIES.NIEDRIG }
    ].forEach(function (item) {
      var row = document.createElement('div');
      row.className = 'oms-stat-row';
      row.innerHTML = '<span class="oms-stat-row__dot" style="background:' + item.color + '"></span>' +
        '<span class="oms-stat-row__label">' + item.label + '</span>' +
        '<span class="oms-stat-row__value">' + item.count + '</span>';
      ticketBreakdownEl.appendChild(row);
    });

    // Recent orders
    var recentEl = document.getElementById('recent-orders');
    recentEl.innerHTML = '';
    var recent = orders.slice().reverse().slice(0, 5);
    if (recent.length === 0) {
      recentEl.innerHTML = '<p class="oms-empty">Noch keine Bestellungen vorhanden.</p>';
    } else {
      recent.forEach(function (o) {
        var row = document.createElement('div');
        row.className = 'oms-recent-row';
        row.innerHTML = '<span class="oms-recent-row__id">' + o.id + '</span>' +
          '<span class="oms-recent-row__customer">' + escapeHtml(o.kunde_name) + '</span>' +
          '<span class="oms-badge" style="background:' + ORDER_STATUSES[o.status].color + '">' + ORDER_STATUSES[o.status].label + '</span>' +
          '<span class="oms-recent-row__total">' + o.total.toFixed(2) + ' \u20AC</span>';
        recentEl.appendChild(row);
      });
    }

    // Recent tickets
    var recentTicketsEl = document.getElementById('recent-tickets');
    recentTicketsEl.innerHTML = '';
    var recentTk = tickets.slice().reverse().slice(0, 5);
    if (recentTk.length === 0) {
      recentTicketsEl.innerHTML = '<p class="oms-empty">Noch keine Tickets vorhanden.</p>';
    } else {
      recentTk.forEach(function (t) {
        var row = document.createElement('div');
        row.className = 'oms-recent-row';
        row.innerHTML = '<span class="oms-recent-row__id">' + t.ticket_id + '</span>' +
          '<span class="oms-recent-row__customer">' + escapeHtml(t.kunde_name) + '</span>' +
          '<span class="oms-badge" style="background:' + TICKET_PRIORITIES[t.prioritaet] + '">' + t.kategorie + '</span>' +
          '<span class="oms-badge oms-badge--outline">' + t.status.replace('_', ' ') + '</span>';
        recentTicketsEl.appendChild(row);
      });
    }
  }

  // ============================================================
  // ORDERS VIEW
  // ============================================================
  function renderOrders() {
    var orders = getOrders();
    var filtered = currentOrderFilter === 'ALLE'
      ? orders
      : orders.filter(function (o) { return o.status === currentOrderFilter; });

    // Filter tabs
    var filterBar = document.getElementById('order-filters');
    filterBar.innerHTML = '';
    ['ALLE'].concat(Object.keys(ORDER_STATUSES)).forEach(function (key) {
      var btn = document.createElement('button');
      btn.className = 'oms-filter-btn' + (currentOrderFilter === key ? ' oms-filter-btn--active' : '');
      btn.textContent = key === 'ALLE' ? 'Alle' : ORDER_STATUSES[key].label;
      btn.addEventListener('click', function () {
        currentOrderFilter = key;
        renderOrders();
      });
      filterBar.appendChild(btn);
    });

    // Table
    var tableBody = document.getElementById('orders-table-body');
    tableBody.innerHTML = '';

    if (filtered.length === 0) {
      tableBody.innerHTML = '<tr><td colspan="7" class="oms-empty">Keine Bestellungen gefunden.</td></tr>';
      return;
    }

    filtered.slice().reverse().forEach(function (o) {
      var tr = document.createElement('tr');
      tr.innerHTML = '<td><strong>' + o.id + '</strong></td>' +
        '<td>' + escapeHtml(o.kunde_name) + '<br><small>' + escapeHtml(o.kunde_email) + '</small></td>' +
        '<td>' + escapeHtml(o.produkt) + '</td>' +
        '<td>' + o.total.toFixed(2) + ' \u20AC</td>' +
        '<td><span class="oms-badge" style="background:' + ORDER_STATUSES[o.status].color + '">' + ORDER_STATUSES[o.status].label + '</span></td>' +
        '<td>' + o.erstellt_am + '</td>' +
        '<td class="oms-actions">' +
          '<select class="oms-select--small" data-order-id="' + o.id + '">' +
            Object.keys(ORDER_STATUSES).map(function (s) {
              return '<option value="' + s + '"' + (o.status === s ? ' selected' : '') + '>' + ORDER_STATUSES[s].label + '</option>';
            }).join('') +
          '</select>' +
        '</td>';
      tableBody.appendChild(tr);
    });

    // Status change handlers
    tableBody.querySelectorAll('.oms-select--small').forEach(function (sel) {
      sel.addEventListener('change', function () {
        updateOrderStatus(this.getAttribute('data-order-id'), this.value);
      });
    });
  }

  function updateOrderStatus(orderId, newStatus) {
    var orders = getOrders();
    var order = orders.find(function (o) { return o.id === orderId; });
    if (!order) return;

    order.status = newStatus;
    order.aktualisiert_am = nowStr();

    if (newStatus === 'VERSANDT' && !order.versand) {
      order.versand = {
        carrier: 'DHL',
        tracking_nr: 'DE' + Math.random().toString().slice(2, 14),
        versanddatum: todayStr(),
        geplante_lieferung: futureDate(3),
        status: 'In Transit'
      };
    }

    saveOrders(orders);
    renderOrders();
    showToast('Bestellung ' + orderId + ' aktualisiert auf "' + ORDER_STATUSES[newStatus].label + '"');
  }

  // New order modal
  function openNewOrderModal() {
    var modal = document.getElementById('modal-new-order');
    modal.classList.add('oms-modal--open');
    document.getElementById('new-order-form').reset();
    updateOrderTotal();
  }

  function closeNewOrderModal() {
    document.getElementById('modal-new-order').classList.remove('oms-modal--open');
  }

  function updateOrderTotal() {
    var productSelect = document.getElementById('order-product');
    var qtyInput = document.getElementById('order-qty');
    var totalEl = document.getElementById('order-total-display');
    var idx = productSelect.selectedIndex;
    var price = PRODUCTS[idx] ? PRODUCTS[idx].price : 0;
    var qty = parseInt(qtyInput.value) || 1;
    totalEl.textContent = (price * qty).toFixed(2) + ' \u20AC';
  }

  function submitNewOrder(e) {
    e.preventDefault();
    var form = e.target;
    var productIdx = form.querySelector('#order-product').selectedIndex;
    var product = PRODUCTS[productIdx];
    var qty = parseInt(form.querySelector('#order-qty').value) || 1;

    var order = {
      id: generateOrderId(),
      kunde_name: form.querySelector('#order-name').value.trim(),
      kunde_email: form.querySelector('#order-email').value.trim(),
      kunde_adresse: form.querySelector('#order-address').value.trim(),
      produkt: product.name,
      menge: qty,
      einzelpreis: product.price,
      total: product.price * qty,
      status: 'NEU',
      erstellt_am: todayStr(),
      aktualisiert_am: nowStr(),
      versand: null
    };

    var orders = getOrders();
    orders.push(order);
    saveOrders(orders);

    closeNewOrderModal();
    renderOrders();
    showToast('Neue Bestellung ' + order.id + ' erstellt!');
  }

  // ============================================================
  // TICKETS VIEW
  // ============================================================
  function renderTickets() {
    var tickets = getTickets();
    var filtered = currentTicketFilter === 'ALLE'
      ? tickets
      : tickets.filter(function (t) { return t.status === currentTicketFilter; });

    // Filter tabs
    var filterBar = document.getElementById('ticket-filters');
    filterBar.innerHTML = '';
    ['ALLE'].concat(TICKET_STATUSES).forEach(function (key) {
      var btn = document.createElement('button');
      btn.className = 'oms-filter-btn' + (currentTicketFilter === key ? ' oms-filter-btn--active' : '');
      btn.textContent = key === 'ALLE' ? 'Alle' : key.replace('_', ' ');
      btn.addEventListener('click', function () {
        currentTicketFilter = key;
        renderTickets();
      });
      filterBar.appendChild(btn);
    });

    var tableBody = document.getElementById('tickets-table-body');
    tableBody.innerHTML = '';

    if (filtered.length === 0) {
      tableBody.innerHTML = '<tr><td colspan="7" class="oms-empty">Keine Tickets gefunden.</td></tr>';
      return;
    }

    filtered.slice().reverse().forEach(function (t) {
      var tr = document.createElement('tr');
      tr.innerHTML = '<td><strong>' + t.ticket_id + '</strong></td>' +
        '<td>' + (t.bestellung_id || '\u2014') + '</td>' +
        '<td>' + escapeHtml(t.kunde_name) + '<br><small>' + escapeHtml(t.kunde_email) + '</small></td>' +
        '<td><span class="oms-badge" style="background:' + (TICKET_PRIORITIES[t.prioritaet] || '#999') + '">' + t.kategorie + '</span></td>' +
        '<td><span class="oms-badge" style="background:' + TICKET_PRIORITIES[t.prioritaet] + '">' + t.prioritaet + '</span></td>' +
        '<td>' +
          '<select class="oms-select--small" data-ticket-id="' + t.ticket_id + '">' +
            TICKET_STATUSES.map(function (s) {
              return '<option value="' + s + '"' + (t.status === s ? ' selected' : '') + '>' + s.replace('_', ' ') + '</option>';
            }).join('') +
          '</select>' +
        '</td>' +
        '<td>' + t.erstellt_am + '</td>';
      tableBody.appendChild(tr);
    });

    tableBody.querySelectorAll('.oms-select--small').forEach(function (sel) {
      sel.addEventListener('change', function () {
        updateTicketStatus(this.getAttribute('data-ticket-id'), this.value);
      });
    });
  }

  function updateTicketStatus(ticketId, newStatus) {
    var tickets = getTickets();
    var ticket = tickets.find(function (t) { return t.ticket_id === ticketId; });
    if (!ticket) return;
    ticket.status = newStatus;
    ticket.aktualisiert_am = nowStr();
    saveTickets(tickets);
    renderTickets();
    showToast('Ticket ' + ticketId + ' aktualisiert auf "' + newStatus.replace('_', ' ') + '"');
  }

  function openNewTicketModal() {
    var modal = document.getElementById('modal-new-ticket');
    modal.classList.add('oms-modal--open');
    document.getElementById('new-ticket-form').reset();

    // Populate order ID dropdown
    var orderSelect = document.getElementById('ticket-order-id');
    orderSelect.innerHTML = '<option value="">— Keine Bestellung —</option>';
    getOrders().forEach(function (o) {
      orderSelect.innerHTML += '<option value="' + o.id + '">' + o.id + ' (' + escapeHtml(o.kunde_name) + ')</option>';
    });
  }

  function closeNewTicketModal() {
    document.getElementById('modal-new-ticket').classList.remove('oms-modal--open');
  }

  function submitNewTicket(e) {
    e.preventDefault();
    var form = e.target;
    var kategorie = form.querySelector('#ticket-category').value;

    var prioritaet = 'MITTEL';
    if (kategorie === 'REKLAMATION' || kategorie === 'RETOURE') prioritaet = 'HOCH';
    else if (kategorie === 'FEEDBACK') prioritaet = 'NIEDRIG';

    var ticket = {
      ticket_id: generateTicketId(),
      bestellung_id: form.querySelector('#ticket-order-id').value || null,
      kunde_name: form.querySelector('#ticket-name').value.trim(),
      kunde_email: form.querySelector('#ticket-email').value.trim(),
      kategorie: kategorie,
      prioritaet: prioritaet,
      status: 'OFFEN',
      beschreibung: form.querySelector('#ticket-description').value.trim(),
      erstellt_am: todayStr(),
      aktualisiert_am: nowStr(),
      sla_deadline: kategorie === 'REKLAMATION' ? futureDate(1) : futureDate(3),
      zustaendig: 'KI',
      naechste_aktion: 'Eingangsbestätigung senden'
    };

    var tickets = getTickets();
    tickets.push(ticket);
    saveTickets(tickets);

    closeNewTicketModal();
    renderTickets();
    showToast('Neues Ticket ' + ticket.ticket_id + ' erstellt (' + kategorie + ')');
  }

  // ============================================================
  // SHIPPING VIEW
  // ============================================================
  function renderShipping() {
    var orders = getOrders();
    var shipped = orders.filter(function (o) { return o.versand; });

    var tableBody = document.getElementById('shipping-table-body');
    tableBody.innerHTML = '';

    if (shipped.length === 0) {
      tableBody.innerHTML = '<tr><td colspan="7" class="oms-empty">Keine Sendungen vorhanden.</td></tr>';
      return;
    }

    shipped.slice().reverse().forEach(function (o) {
      var v = o.versand;
      var daysSince = daysBetween(v.versanddatum, todayStr());
      var anomaly = '';
      if (o.status === 'VERSANDT' && daysSince > 5) {
        anomaly = '<span class="oms-badge" style="background:#ef4444">Verzögerung!</span>';
      }

      var tr = document.createElement('tr');
      tr.innerHTML = '<td><strong>' + o.id + '</strong></td>' +
        '<td>' + escapeHtml(o.kunde_name) + '</td>' +
        '<td><span class="oms-badge" style="background:#8b5cf6">' + escapeHtml(v.carrier) + '</span></td>' +
        '<td><code>' + escapeHtml(v.tracking_nr) + '</code></td>' +
        '<td>' + v.versanddatum + '</td>' +
        '<td>' + v.geplante_lieferung + '</td>' +
        '<td>' + (anomaly || '<span class="oms-badge" style="background:#10b981">OK</span>') + '</td>';
      tableBody.appendChild(tr);
    });
  }

  // ============================================================
  // COMMUNICATION VIEW
  // ============================================================
  function renderCommunication() {
    var templateSelect = document.getElementById('comm-template');
    var orderSelect = document.getElementById('comm-order');
    var previewEl = document.getElementById('comm-preview');

    // Populate orders
    orderSelect.innerHTML = '<option value="">— Bestellung wählen —</option>';
    getOrders().forEach(function (o) {
      orderSelect.innerHTML += '<option value="' + o.id + '">' + o.id + ' — ' + escapeHtml(o.kunde_name) + '</option>';
    });

    templateSelect.onchange = function () { updateCommPreview(); };
    orderSelect.onchange = function () { updateCommPreview(); };
  }

  function updateCommPreview() {
    var template = document.getElementById('comm-template').value;
    var orderId = document.getElementById('comm-order').value;
    var previewEl = document.getElementById('comm-preview');

    if (!template || !orderId) {
      previewEl.innerHTML = '<p class="oms-empty">Bitte Vorlage und Bestellung wählen.</p>';
      return;
    }

    var orders = getOrders();
    var order = orders.find(function (o) { return o.id === orderId; });
    if (!order) return;

    var text = generateEmail(template, order);
    previewEl.innerHTML = '<div class="oms-email-preview">' + text + '</div>';
  }

  function generateEmail(template, order) {
    var name = escapeHtml(order.kunde_name);
    var id = order.id;

    switch (template) {
      case 'bestellbestaetigung':
        return '<p><strong>Betreff:</strong> Ihre Bestellung ' + id + ' – Bestätigung</p><hr>' +
          '<p>Liebe/r ' + name + ',</p>' +
          '<p>vielen Dank für Ihre Bestellung! Hier Ihre Zusammenfassung:</p>' +
          '<ul>' +
            '<li><strong>Bestellung:</strong> ' + id + '</li>' +
            '<li><strong>Produkt:</strong> ' + escapeHtml(order.produkt) + '</li>' +
            '<li><strong>Menge:</strong> ' + order.menge + '</li>' +
            '<li><strong>Gesamt:</strong> ' + order.total.toFixed(2) + ' €</li>' +
          '</ul>' +
          '<p>Wir bearbeiten Ihre Bestellung so schnell wie möglich und informieren Sie, sobald Ihr Paket auf dem Weg ist.</p>' +
          '<p>Bei Fragen stehen wir Ihnen jederzeit gerne zur Verfügung.</p>' +
          '<p>Herzliche Grüße,<br>Ihr Berlin Wimmelbild Team</p>';

      case 'versandbestaetigung':
        var tracking = order.versand ? order.versand.tracking_nr : '[TRACKING-NR]';
        var carrier = order.versand ? order.versand.carrier : '[CARRIER]';
        var lieferung = order.versand ? order.versand.geplante_lieferung : '[DATUM]';
        return '<p><strong>Betreff:</strong> Ihre Bestellung ' + id + ' wurde versandt!</p><hr>' +
          '<p>Liebe/r ' + name + ',</p>' +
          '<p>tolle Neuigkeiten! Ihre Bestellung ' + id + ' ist auf dem Weg zu Ihnen.</p>' +
          '<ul>' +
            '<li><strong>Versanddienstleister:</strong> ' + escapeHtml(carrier) + '</li>' +
            '<li><strong>Tracking-Nummer:</strong> ' + escapeHtml(tracking) + '</li>' +
            '<li><strong>Voraussichtliche Lieferung:</strong> ' + escapeHtml(lieferung) + '</li>' +
          '</ul>' +
          '<p>Sie können den Status Ihres Pakets jederzeit online verfolgen.</p>' +
          '<p>Herzliche Grüße,<br>Ihr Berlin Wimmelbild Team</p>';

      case 'lieferverzoegerung':
        return '<p><strong>Betreff:</strong> Wichtige Info zu Ihrer Bestellung ' + id + '</p><hr>' +
          '<p>Liebe/r ' + name + ',</p>' +
          '<p>leider müssen wir Ihnen mitteilen, dass es bei Ihrer Bestellung ' + id + ' zu einer Verzögerung kommt. Wir entschuldigen uns aufrichtig für die Unannehmlichkeiten.</p>' +
          '<p>Wir arbeiten daran, Ihre Bestellung so schnell wie möglich zu versenden, und halten Sie über den Fortschritt auf dem Laufenden.</p>' +
          '<p>Als kleine Entschädigung möchten wir Ihnen einen Gutscheincode über 10% auf Ihre nächste Bestellung anbieten: <strong>SORRY10</strong></p>' +
          '<p>Bei weiteren Fragen kontaktieren Sie uns gerne.</p>' +
          '<p>Mit freundlichen Grüßen,<br>Ihr Berlin Wimmelbild Team</p>';

      case 'bewertungsanfrage':
        return '<p><strong>Betreff:</strong> Wie gefällt Ihnen Ihr Berlin Wimmelbild?</p><hr>' +
          '<p>Liebe/r ' + name + ',</p>' +
          '<p>Ihre Bestellung ' + id + ' wurde vor einigen Tagen geliefert und wir hoffen, Sie sind begeistert!</p>' +
          '<p>Wir würden uns riesig über Ihre Bewertung freuen. Ihr Feedback hilft uns und anderen Kunden enorm.</p>' +
          '<p>Haben Sie Fragen oder Anmerkungen? Wir sind jederzeit für Sie da.</p>' +
          '<p>Vielen Dank und herzliche Grüße,<br>Ihr Berlin Wimmelbild Team</p>';

      case 'reklamation':
        return '<p><strong>Betreff:</strong> Ihre Reklamation zu Bestellung ' + id + ' – Eingangsbestätigung</p><hr>' +
          '<p>Liebe/r ' + name + ',</p>' +
          '<p>vielen Dank, dass Sie sich bei uns gemeldet haben. Wir haben Ihre Reklamation zu Bestellung ' + id + ' erhalten und nehmen Ihr Anliegen sehr ernst.</p>' +
          '<p>Wir prüfen den Sachverhalt und melden uns innerhalb von 24 Stunden mit einer Lösung bei Ihnen. Mögliche Optionen:</p>' +
          '<ul>' +
            '<li>Kostenloser Ersatzversand</li>' +
            '<li>Vollständige Rückerstattung</li>' +
            '<li>Gutschein für eine zukünftige Bestellung</li>' +
          '</ul>' +
          '<p>Für Rückfragen stehen wir Ihnen jederzeit zur Verfügung.</p>' +
          '<p>Mit freundlichen Grüßen,<br>Ihr Berlin Wimmelbild Team</p>';

      default:
        return '<p class="oms-empty">Vorlage nicht gefunden.</p>';
    }
  }

  // ============================================================
  // DEMO DATA
  // ============================================================
  function loadDemoData() {
    if (getOrders().length > 0) return;

    var demoOrders = [
      { id: 'ORD-001001', kunde_name: 'Max Mustermann', kunde_email: 'max@example.de', kunde_adresse: 'Berliner Str. 42, 10115 Berlin', produkt: 'Berlin Wimmelbild Poster', menge: 1, einzelpreis: 29, total: 29, status: 'GELIEFERT', erstellt_am: '2026-03-28', aktualisiert_am: '2026-04-01 14:00', versand: { carrier: 'DHL', tracking_nr: 'DE123456789012', versanddatum: '2026-03-29', geplante_lieferung: '2026-04-01', status: 'Zugestellt' } },
      { id: 'ORD-001002', kunde_name: 'Anna Schmidt', kunde_email: 'anna.s@example.de', kunde_adresse: 'Prenzlauer Allee 15, 10405 Berlin', produkt: 'Berlin Wimmelbild Poster + Rahmen', menge: 1, einzelpreis: 59, total: 59, status: 'VERSANDT', erstellt_am: '2026-03-30', aktualisiert_am: '2026-03-31 10:00', versand: { carrier: 'DPD', tracking_nr: 'DE987654321098', versanddatum: '2026-03-31', geplante_lieferung: '2026-04-03', status: 'In Transit' } },
      { id: 'ORD-001003', kunde_name: 'Thomas Weber', kunde_email: 'thomas.w@example.de', kunde_adresse: 'Kastanienallee 77, 10435 Berlin', produkt: 'Berlin Wimmelbild Poster', menge: 2, einzelpreis: 29, total: 58, status: 'IN_BEARBEITUNG', erstellt_am: '2026-04-01', aktualisiert_am: '2026-04-01 16:00', versand: null },
      { id: 'ORD-001004', kunde_name: 'Lisa Meyer', kunde_email: 'lisa.m@example.de', kunde_adresse: 'Friedrichstr. 200, 10117 Berlin', produkt: 'Berlin Wimmelbild Poster + Rahmen', menge: 1, einzelpreis: 59, total: 59, status: 'NEU', erstellt_am: '2026-04-02', aktualisiert_am: '2026-04-02 09:30', versand: null },
      { id: 'ORD-001005', kunde_name: 'Jan Becker', kunde_email: 'jan.b@example.de', kunde_adresse: 'Oranienstr. 5, 10999 Berlin', produkt: 'Berlin Wimmelbild Poster', menge: 1, einzelpreis: 29, total: 29, status: 'STORNIERT', erstellt_am: '2026-03-25', aktualisiert_am: '2026-03-26 11:00', versand: null }
    ];

    var demoTickets = [
      { ticket_id: 'TK-001001', bestellung_id: 'ORD-001001', kunde_name: 'Max Mustermann', kunde_email: 'max@example.de', kategorie: 'FEEDBACK', prioritaet: 'NIEDRIG', status: 'GELOEST', beschreibung: 'Tolles Poster, vielen Dank!', erstellt_am: '2026-04-02', aktualisiert_am: '2026-04-02 15:00', sla_deadline: '2026-04-05', zustaendig: 'KI', naechste_aktion: 'Bewertung angefragt' },
      { ticket_id: 'TK-001002', bestellung_id: 'ORD-001002', kunde_name: 'Anna Schmidt', kunde_email: 'anna.s@example.de', kategorie: 'FRAGE', prioritaet: 'MITTEL', status: 'OFFEN', beschreibung: 'Wann kommt mein Paket an?', erstellt_am: '2026-04-03', aktualisiert_am: '2026-04-03 08:00', sla_deadline: '2026-04-06', zustaendig: 'KI', naechste_aktion: 'Tracking-Info senden' },
      { ticket_id: 'TK-001003', bestellung_id: 'ORD-001003', kunde_name: 'Thomas Weber', kunde_email: 'thomas.w@example.de', kategorie: 'REKLAMATION', prioritaet: 'HOCH', status: 'IN_BEARBEITUNG', beschreibung: 'Das Poster hat einen Knick in der Ecke.', erstellt_am: '2026-04-03', aktualisiert_am: '2026-04-03 10:00', sla_deadline: '2026-04-04', zustaendig: 'KI', naechste_aktion: 'Ersatz anbieten' }
    ];

    saveOrders(demoOrders);
    saveTickets(demoTickets);
    saveData(STORAGE_KEYS.nextOrderId, 1006);
    saveData(STORAGE_KEYS.nextTicketId, 1004);
  }

  // ============================================================
  // UTILITY FUNCTIONS
  // ============================================================
  function escapeHtml(str) {
    if (!str) return '';
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  function futureDate(days) {
    var d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function daysBetween(dateStr1, dateStr2) {
    var d1 = new Date(dateStr1);
    var d2 = new Date(dateStr2);
    return Math.floor((d2 - d1) / (1000 * 60 * 60 * 24));
  }

  function showToast(message) {
    var toast = document.getElementById('oms-toast');
    toast.textContent = message;
    toast.classList.add('oms-toast--visible');
    setTimeout(function () {
      toast.classList.remove('oms-toast--visible');
    }, 3000);
  }

  // ============================================================
  // INITIALIZATION
  // ============================================================
  function init() {
    loadDemoData();
    initNavigation();

    // New order modal
    document.getElementById('btn-new-order').addEventListener('click', openNewOrderModal);
    document.getElementById('close-new-order').addEventListener('click', closeNewOrderModal);
    document.getElementById('new-order-form').addEventListener('submit', submitNewOrder);
    document.getElementById('order-product').addEventListener('change', updateOrderTotal);
    document.getElementById('order-qty').addEventListener('input', updateOrderTotal);

    // New ticket modal
    document.getElementById('btn-new-ticket').addEventListener('click', openNewTicketModal);
    document.getElementById('close-new-ticket').addEventListener('click', closeNewTicketModal);
    document.getElementById('new-ticket-form').addEventListener('submit', submitNewTicket);

    // Copy email
    document.getElementById('btn-copy-email').addEventListener('click', function () {
      var preview = document.getElementById('comm-preview');
      var text = preview.innerText || preview.textContent;
      navigator.clipboard.writeText(text).then(function () {
        showToast('E-Mail-Text in Zwischenablage kopiert!');
      });
    });

    // Close modals on backdrop click
    document.querySelectorAll('.oms-modal').forEach(function (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal) {
          modal.classList.remove('oms-modal--open');
        }
      });
    });

    // Reset demo data
    document.getElementById('btn-reset-demo').addEventListener('click', function () {
      if (confirm('Alle Daten zurücksetzen und Demo-Daten neu laden?')) {
        localStorage.removeItem(STORAGE_KEYS.orders);
        localStorage.removeItem(STORAGE_KEYS.tickets);
        localStorage.removeItem(STORAGE_KEYS.nextOrderId);
        localStorage.removeItem(STORAGE_KEYS.nextTicketId);
        loadDemoData();
        switchView('dashboard');
        showToast('Demo-Daten wurden zurückgesetzt.');
      }
    });

    // Initial render
    renderDashboard();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
