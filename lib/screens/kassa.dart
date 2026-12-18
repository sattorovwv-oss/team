import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../i18n.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';

/// «Kassada toʻlash»: POST /checkout → /scan … → /pay → чек.
class KassaScreen extends StatefulWidget {
  const KassaScreen({super.key});
  @override
  State<KassaScreen> createState() => _KassaScreenState();
}

class _KassaScreenState extends State<KassaScreen> {
  CheckoutSession? s;
  Receipt? receipt;
  Object? error;
  bool scanning = false, paying = false;
  final scanned = <CheckoutLine>[];
  CheckoutLine? lastScan;
  String method = 'card';
  bool useBonus = false;
  final feed = ScrollController();
  bool _stop = false;

  @override
  void initState() {
    super.initState();
    _start();
  }

  @override
  void dispose() {
    _stop = true;
    feed.dispose();
    super.dispose();
  }

  Future<void> _start() async {
    setState(() => error = null);
    try {
      final st = context.read<AppState>();
      final ses = await st.api.startCheckout();
      if (!mounted) return;
      setState(() {
        s = ses;
        scanned
          ..clear()
          ..addAll(ses.items.where((e) => e.scanned));
      });
      _autoScan();
    } catch (e) {
      if (mounted) setState(() => error = e);
    }
  }

  Future<void> _autoScan() async {
    final api = context.read<AppState>().api;
    setState(() => scanning = true);
    while (!_stop && mounted && s != null && !s!.allScanned) {
      await Future.delayed(const Duration(milliseconds: 650));
      if (_stop || !mounted) return;
      try {
        final (line, ses, _) = await api.scan(s!.id);
        if (!mounted) return;
        HapticFeedback.selectionClick();
        SystemSound.play(SystemSoundType.click);
        setState(() {
          s = ses;
          lastScan = line;
          scanned.add(line);
        });
        _scrollFeed();
      } catch (e) {
        if (mounted) showErr(context, e);
        break;
      }
    }
    if (mounted) setState(() => scanning = false);
  }

  Future<void> _scanAll() async {
    _stop = true;
    try {
      final ses = await context.read<AppState>().api.scanAll(s!.id);
      if (!mounted) return;
      setState(() {
        s = ses;
        scanned
          ..clear()
          ..addAll(ses.items);
        scanning = false;
      });
      _scrollFeed();
    } catch (e) {
      if (mounted) showErr(context, e);
    }
  }

  void _scrollFeed() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (feed.hasClients) feed.animateTo(feed.position.maxScrollExtent, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
    });
  }

  Future<void> _pay() async {
    final st = context.read<AppState>();
    setState(() => paying = true);
    try {
      final total = s!.subtotal;
      final bonus = useBonus ? (st.user?.bonusBalance ?? 0).clamp(0, total) : 0;
      final r = await st.api.pay(s!.id, method, useBonus: bonus);
      HapticFeedback.mediumImpact();
      if (!mounted) return;
      setState(() => receipt = r);
      st.refreshCart().catchError((_) {});
      st.refreshUser().catchError((_) {});
    } catch (e) {
      if (mounted) showErr(context, e);
    } finally {
      if (mounted) setState(() => paying = false);
    }
  }

  Future<void> _leave() async {
    _stop = true;
    final st = context.read<AppState>();
    if (s != null && receipt == null) {
      try {
        await st.api.cancelCheckout(s!.id);
      } catch (_) {}
    }
    if (mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (did, _) {
        if (!did) _leave();
      },
      child: Scaffold(
        backgroundColor: K.rail,
        appBar: AppBar(
          backgroundColor: K.railD,
          title: Text(receipt != null ? T.of('receipt') : T.of('till')),
          leading: IconButton(icon: const Icon(Icons.close), onPressed: _leave),
        ),
        body: error != null
            ? ErrorView(error!, _start)
            : s == null
                ? const Loading()
                : (receipt != null ? _ReceiptView(receipt!, onDone: () => Navigator.of(context).popUntil((r) => r.isFirst)) : _till()),
      ),
    );
  }

  Widget _till() {
    final ses = s!;
    final ready = ses.allScanned;
    final bonus = context.select<AppState, int>((st) => st.user?.bonusBalance ?? 0);
    return Column(children: [
      // дисплей кассы
      Container(
        margin: const EdgeInsets.fromLTRB(16, 16, 16, 0),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: const Color(0xFF0E1A10), borderRadius: BorderRadius.circular(12), border: Border.all(color: K.railL, width: 3)),
        child: DefaultTextStyle(
          style: const TextStyle(fontFamily: K.till, color: Color(0xFF7CFF7C)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(lastScan?.name.t ?? T.of('scanning'), maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 15)),
            const SizedBox(height: 4),
            Row(children: [
              Text(T.fmt('scanned_of', {'a': ses.scannedCount, 'b': ses.positions}), style: const TextStyle(fontSize: 13)),
              const Spacer(),
              Text(T.number(ses.runningTotal), style: const TextStyle(fontSize: 34, fontWeight: FontWeight.w700)),
            ]),
          ]),
        ),
      ),
      const SizedBox(height: 8),
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(4),
          child: LinearProgressIndicator(value: ses.positions == 0 ? 0 : ses.scannedCount / ses.positions, color: K.yellow, backgroundColor: K.railD, minHeight: 6),
        ),
      ),
      // лента чека
      Expanded(
        child: Container(
          margin: const EdgeInsets.fromLTRB(28, 12, 28, 0),
          decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadius.vertical(top: Radius.circular(4))),
          child: ListView.builder(
            controller: feed,
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
            itemCount: scanned.length + 1,
            itemBuilder: (_, i) {
              if (i == 0) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text('KORZINKA 3D\n${'-' * 28}', textAlign: TextAlign.center, style: const TextStyle(fontFamily: K.till, fontWeight: FontWeight.w700)),
                );
              }
              final l = scanned[i - 1];
              return TweenAnimationBuilder<double>(
                key: ValueKey('sc$i'),
                tween: Tween(begin: 0, end: 1),
                duration: const Duration(milliseconds: 300),
                builder: (_, v, child) => Opacity(opacity: v, child: Transform.translate(offset: Offset(0, (1 - v) * 12), child: child)),
                child: _TillLine(l),
              );
            },
          ),
        ),
      ),
      Container(
        color: K.railD,
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
        child: SafeArea(
          top: false,
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 250),
            child: !ready
                ? Row(key: const ValueKey('scan'), children: [
                    if (scanning) const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: K.yellow)),
                    const SizedBox(width: 12),
                    Expanded(child: Text(T.of('scanning'), style: const TextStyle(color: K.onRail, fontWeight: FontWeight.w600))),
                    FilledButton(
                      style: FilledButton.styleFrom(backgroundColor: K.yellow, foregroundColor: K.ink, minimumSize: const Size(0, 44)),
                      onPressed: _scanAll,
                      child: Text(T.of('scan_all')),
                    ),
                  ])
                : Column(key: const ValueKey('pay'), crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
                    Text(T.of('how_pay'), style: const TextStyle(color: K.onRail, fontSize: 18, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 10),
                    Row(children: [
                      for (final m in const [('card', Icons.credit_card), ('cash', Icons.payments_outlined), ('app', Icons.phone_iphone)])
                        Expanded(
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 4),
                            child: _PayOpt(icon: m.$2, label: T.of('pay_${m.$1}'), selected: method == m.$1, onTap: () => setState(() => method = m.$1)),
                          ),
                        ),
                    ]),
                    if (bonus > 0)
                      SwitchListTile(
                        contentPadding: EdgeInsets.zero,
                        value: useBonus,
                        activeThumbColor: K.yellow,
                        onChanged: (v) => setState(() => useBonus = v),
                        title: Text(T.of('use_bonus'), style: const TextStyle(color: K.onRail, fontWeight: FontWeight.w600)),
                        subtitle: Text(T.fmt('bonus_available', {'s': T.money(bonus)}), style: TextStyle(color: K.onRail.withValues(alpha: .7))),
                      ),
                    const SizedBox(height: 6),
                    if (ses.savings > 0) Text('${T.of('savings')}: ${T.money(ses.savings)}', style: const TextStyle(color: Color(0xFF8BE28B))),
                    const SizedBox(height: 6),
                    FilledButton(
                      onPressed: paying ? null : _pay,
                      child: paying
                          ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                          : Text('${T.of('pay')} · ${T.money(useBonus ? (ses.subtotal - bonus).clamp(0, ses.subtotal) : ses.subtotal)}'),
                    ),
                  ]),
          ),
        ),
      ),
    ]);
  }
}

class _TillLine extends StatelessWidget {
  final CheckoutLine l;
  const _TillLine(this.l);
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: DefaultTextStyle(
          style: const TextStyle(fontFamily: K.till, color: K.ink, fontSize: 13),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(l.name.t, maxLines: 2, overflow: TextOverflow.ellipsis),
            Row(children: [
              Expanded(child: Text('  ${T.qty(l.quantity, l.unit)} × ${T.number(l.price)}', style: const TextStyle(color: K.dim))),
              Text(T.number(l.total), style: const TextStyle(fontWeight: FontWeight.w700)),
            ]),
            if (l.savings > 0) Text('  −${T.number(l.savings)}', style: const TextStyle(color: K.green)),
          ]),
        ),
      );
}

class _PayOpt extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool selected;
  final VoidCallback onTap;
  const _PayOpt({required this.icon, required this.label, required this.selected, required this.onTap});
  @override
  Widget build(BuildContext context) => Material(
        color: selected ? K.yellow : K.railL,
        borderRadius: BorderRadius.circular(12),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 12),
            child: Column(children: [
              Icon(icon, color: selected ? K.ink : K.onRail),
              const SizedBox(height: 4),
              Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: selected ? K.ink : K.onRail, fontWeight: FontWeight.w700, fontSize: 13)),
            ]),
          ),
        ),
      );
}

class _ReceiptView extends StatelessWidget {
  final Receipt r;
  final VoidCallback onDone;
  const _ReceiptView(this.r, {required this.onDone});

  @override
  Widget build(BuildContext context) {
    final d = r.paidAt;
    String two(int v) => v.toString().padLeft(2, '0');
    return ListView(padding: const EdgeInsets.all(20), children: [
      const Icon(Icons.check_circle, color: Color(0xFF8BE28B), size: 64),
      const SizedBox(height: 8),
      Text(T.of('thanks'), textAlign: TextAlign.center, style: const TextStyle(color: K.onRail, fontSize: 22, fontWeight: FontWeight.w800)),
      const SizedBox(height: 16),
      Container(
        padding: const EdgeInsets.all(18),
        decoration: const ShapeDecoration(color: Colors.white, shape: TicketBorder(notch: 12)),
        child: DefaultTextStyle(
          style: const TextStyle(fontFamily: K.till, color: K.ink, fontSize: 13),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            const Text('KORZINKA 3D', textAlign: TextAlign.center, style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
            Text('${T.of('receipt')} № ${r.number}', textAlign: TextAlign.center),
            Text('${two(d.day)}.${two(d.month)}.${d.year} ${two(d.hour)}:${two(d.minute)}', textAlign: TextAlign.center),
            Text('-' * 32, maxLines: 1, overflow: TextOverflow.clip),
            for (final l in r.items) ...[
              Text(l.name.t),
              Row(children: [
                Expanded(child: Text('  ${T.qty(l.quantity, l.unit)} × ${T.number(l.price)}')),
                Text(T.number(l.total)),
              ]),
            ],
            Text('-' * 32, maxLines: 1, overflow: TextOverflow.clip),
            KvRow(T.of('subtotal'), T.number(r.subtotal)),
            if (r.savings > 0) KvRow(T.of('savings'), '−${T.number(r.savings)}'),
            if (r.bonusUsed > 0) KvRow(T.of('bonus_used'), '−${T.number(r.bonusUsed)}'),
            KvRow(T.of('total'), T.money(r.total), bold: true),
            KvRow(T.of('payment'), T.of('pay_${r.paymentMethod}')),
            Text('-' * 32, maxLines: 1, overflow: TextOverflow.clip),
            KvRow(T.of('bonus_earned'), '+${T.number(r.bonusEarned)}', color: K.green),
            KvRow(T.of('bonus_balance'), T.number(r.bonusBalance)),
            if (r.demo || r.note.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(r.note.isNotEmpty ? r.note : T.of('demo'), textAlign: TextAlign.center, style: const TextStyle(color: K.dim, fontSize: 11)),
            ],
          ]),
        ),
      ),
      const SizedBox(height: 20),
      FilledButton(onPressed: onDone, child: Text(T.of('done'))),
    ]);
  }
}
