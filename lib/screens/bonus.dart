import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../i18n.dart';
import '../models.dart';
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';

class BonusScreen extends StatelessWidget {
  const BonusScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final st = context.read<AppState>();
    return Scaffold(
      appBar: AppBar(title: Text(T.of('bonus_card'))),
      body: Async<MyBonus>(
        load: () => st.api.bonus(),
        builder: (context, b, reload) => RefreshIndicator(
          onRefresh: reload,
          child: ListView(padding: const EdgeInsets.all(16), children: [
            AspectRatio(
              aspectRatio: 1.7,
              child: Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(20),
                  gradient: const LinearGradient(colors: [K.red, Color(0xFFF05A3F)], begin: Alignment.topLeft, end: Alignment.bottomRight),
                  boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 12, offset: Offset(0, 6))],
                ),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    const Icon(Icons.shopping_basket_outlined, color: Colors.white),
                    const SizedBox(width: 8),
                    Text(T.of('bonus_card'), style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w800)),
                  ]),
                  const Spacer(),
                  Text(T.of('bonus_balance'), style: const TextStyle(color: Colors.white70)),
                  Text(T.money(b.balance), style: const TextStyle(color: Colors.white, fontSize: 34, fontWeight: FontWeight.w800, fontStyle: FontStyle.italic)),
                  const SizedBox(height: 6),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: const ShapeDecoration(color: K.yellow, shape: TicketBorder(notch: 5)),
                    child: Text(T.fmt('cashback', {'p': (b.rate * 100).toStringAsFixed(b.rate * 100 % 1 == 0 ? 0 : 1)}), style: const TextStyle(fontWeight: FontWeight.w700)),
                  ),
                ]),
              ),
            ),
            const SizedBox(height: 20),
            Text(T.of('bonus_history'), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            if (b.history.items.isEmpty) Text(T.of('empty'), style: const TextStyle(color: K.dim)),
            for (final t in b.history.items)
              Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: (t.amount >= 0 ? K.green : K.red).withValues(alpha: .12),
                    child: Icon(t.amount >= 0 ? Icons.add : Icons.remove, color: t.amount >= 0 ? K.green : K.red),
                  ),
                  title: Text(t.description.isNotEmpty ? t.description : T.of('tx_${t.type}')),
                  subtitle: Text('${T.of('tx_${t.type}')} · ${t.createdAt.day.toString().padLeft(2, '0')}.${t.createdAt.month.toString().padLeft(2, '0')}.${t.createdAt.year}'),
                  trailing: Text('${t.amount >= 0 ? '+' : ''}${T.number(t.amount)}',
                      style: TextStyle(fontWeight: FontWeight.w800, color: t.amount >= 0 ? K.green : K.red, fontSize: 16)),
                ),
              ),
          ]),
        ),
      ),
    );
  }
}
