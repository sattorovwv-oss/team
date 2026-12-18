import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../i18n.dart';
import '../main.dart' show Logo;
import '../state.dart';
import '../theme.dart';
import '../widgets.dart';

class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key});
  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  bool register = false;
  bool busy = false;
  bool hide = true;
  final f = GlobalKey<FormState>();
  final phone = TextEditingController(text: '+998');
  final pass = TextEditingController();
  final name = TextEditingController();
  final email = TextEditingController();

  String get _phone => phone.text.replaceAll(RegExp(r'[^\d+]'), '');

  Future<void> _submit() async {
    if (!f.currentState!.validate()) return;
    setState(() => busy = true);
    final st = context.read<AppState>();
    try {
      if (register) {
        await st.register(phone: _phone, fullName: name.text.trim(), password: pass.text, email: email.text.trim());
      } else {
        await st.login(_phone, pass.text);
      }
      if (!mounted) return;
      if (register) toast(context, T.of('signup_gift'));
      Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) showErr(context, e);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: K.red,
      appBar: AppBar(),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: Column(children: [
              const Logo(size: 56, light: true),
              const SizedBox(height: 24),
              Container(
                padding: const EdgeInsets.all(20),
                decoration: const ShapeDecoration(color: K.paper, shape: TicketBorder(notch: 14)),
                child: Form(
                  key: f,
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    Text(T.of(register ? 'register' : 'login'), style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800)),
                    if (register) ...[
                      const SizedBox(height: 6),
                      Row(children: [
                        const Icon(Icons.card_giftcard, color: K.red, size: 18),
                        const SizedBox(width: 6),
                        Expanded(child: Text(T.of('signup_gift'), style: const TextStyle(color: K.red, fontWeight: FontWeight.w600))),
                      ]),
                    ],
                    const SizedBox(height: 18),
                    if (register) ...[
                      TextFormField(
                        controller: name,
                        textCapitalization: TextCapitalization.words,
                        decoration: InputDecoration(labelText: T.of('full_name'), prefixIcon: const Icon(Icons.person_outline)),
                        validator: (v) => (v ?? '').trim().length < 2 ? T.of('full_name') : null,
                      ),
                      const SizedBox(height: 12),
                    ],
                    TextFormField(
                      controller: phone,
                      keyboardType: TextInputType.phone,
                      decoration: InputDecoration(labelText: T.of('phone'), prefixIcon: const Icon(Icons.phone_outlined), hintText: '+998 90 000 00 00'),
                      validator: (v) => RegExp(r'^\+?\d{9,15}$').hasMatch(_phone) ? null : T.of('phone'),
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: pass,
                      obscureText: hide,
                      decoration: InputDecoration(
                        labelText: T.of('password'),
                        prefixIcon: const Icon(Icons.lock_outline),
                        suffixIcon: IconButton(icon: Icon(hide ? Icons.visibility_outlined : Icons.visibility_off_outlined), onPressed: () => setState(() => hide = !hide)),
                      ),
                      validator: (v) => (v ?? '').length < (register ? 6 : 1) ? T.of('password') : null,
                      onFieldSubmitted: (_) => _submit(),
                    ),
                    if (register) ...[
                      const SizedBox(height: 12),
                      TextFormField(controller: email, keyboardType: TextInputType.emailAddress, decoration: InputDecoration(labelText: T.of('email'), prefixIcon: const Icon(Icons.alternate_email))),
                    ],
                    const SizedBox(height: 20),
                    FilledButton(
                      onPressed: busy ? null : _submit,
                      child: busy ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white)) : Text(T.of(register ? 'register' : 'login')),
                    ),
                    const SizedBox(height: 8),
                    TextButton(onPressed: () => setState(() => register = !register), child: Text(T.of(register ? 'have_account' : 'no_account'))),
                  ]),
                ),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}
