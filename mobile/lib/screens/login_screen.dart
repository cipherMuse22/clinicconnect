import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/session.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import 'forgot_password_screen.dart';
import 'register_screen.dart';

/// Sign in: branded image on top, white sheet with the form sliding up over it (the phone version of
/// the website's split screen). The logo takes you back to the welcome page.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  bool _hide = true;
  static final _emailRe = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');
  bool get _emailOk => _emailRe.hasMatch(_email.text.trim());

  @override
  void initState() {
    super.initState();
    final pre = context.read<Session>().prefillEmail;
    if (pre != null) _email.text = pre;
  }

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _busy = true);
    try {
      await context.read<Session>().login(_email.text, _password.text);
      // Login sits on top of the welcome page, so close it once signed in.
      if (mounted) Navigator.of(context).popUntil((r) => r.isFirst);
    } catch (e) {
      if (mounted) showMessage(context, errorText(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = context.watch<Session>();
    final notice = session.notice;
    final success = session.successNotice;
    if (session.prefillEmail != null && _email.text.isEmpty) _email.text = session.prefillEmail!;
    final h = MediaQuery.of(context).size.height;
    final heroH = (h * 0.44).clamp(280.0, 460.0);

    return Scaffold(
      backgroundColor: kNavy,
      body: Stack(children: [
        // Top: image, gradient, logo, tagline
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: heroH,
          child: Stack(fit: StackFit.expand, children: [
            Image.asset('assets/login-hero.jpg', fit: BoxFit.cover, alignment: Alignment.center, errorBuilder: (_, __, ___) => const ColoredBox(color: kNavy)),
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [kNavy.withValues(alpha: 0.92), kNavy.withValues(alpha: 0.55), kTeal.withValues(alpha: 0.78)],
                ),
              ),
            ),
            SafeArea(
              bottom: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(24, 14, 24, 56),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  InkWell(
                    borderRadius: BorderRadius.circular(12),
                    onTap: () => Navigator.of(context).popUntil((r) => r.isFirst),
                    child: const Padding(
                      padding: EdgeInsets.symmetric(vertical: 4),
                      child: Row(mainAxisSize: MainAxisSize.min, children: [
                        Icon(Icons.local_hospital, size: 26, color: Color(0xFF7DD3C8)),
                        SizedBox(width: 8),
                        Text.rich(TextSpan(children: [
                          TextSpan(text: 'Clinic', style: TextStyle(fontWeight: FontWeight.w500)),
                          TextSpan(text: 'Connect', style: TextStyle(fontWeight: FontWeight.w900)),
                        ]), style: TextStyle(color: Colors.white, fontSize: 18)),
                      ]),
                    ),
                  ),
                  const Spacer(),
                  const Text('Less waiting.\nBetter care.', style: TextStyle(color: Colors.white, fontSize: 32, fontWeight: FontWeight.w900, height: 1.1, letterSpacing: -0.5)),
                  const SizedBox(height: 8),
                  const Text('Book visits, check in and skip the waiting room.', style: TextStyle(color: Color(0xFFD5F2EE), fontSize: 14)),
                ]),
              ),
            ),
          ]),
        ),
        // Bottom: white sheet overlapping the image
        Positioned.fill(
          top: heroH - 34,
          child: Container(
            decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadius.vertical(top: Radius.circular(32))),
            child: LayoutBuilder(builder: (context, c) {
              return SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(24, 28, 24, 16),
                child: Center(
                  child: ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: 440, minHeight: (c.maxHeight - 44).clamp(0.0, double.infinity)),
                    child: IntrinsicHeight(
                      child: Form(
                        key: _form,
                        autovalidateMode: AutovalidateMode.onUserInteraction,
                        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                          const Text('Welcome back', style: TextStyle(color: kNavy, fontSize: 26, fontWeight: FontWeight.w900, letterSpacing: -0.5)),
                          const SizedBox(height: 4),
                          const Text('Sign in to manage your visits', style: TextStyle(color: kSubtle, fontSize: 15)),
                          const SizedBox(height: 20),
                          if (success != null)
                            Container(
                              margin: const EdgeInsets.only(bottom: 16),
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(color: kTealSoft, borderRadius: BorderRadius.circular(14), border: Border.all(color: kTeal.withValues(alpha: 0.4))),
                              child: Row(children: [
                                const Icon(Icons.check_circle, color: kTeal),
                                const SizedBox(width: 10),
                                Expanded(child: Text(success, style: const TextStyle(color: kTealDark, fontWeight: FontWeight.w700))),
                              ]),
                            ),
                          if (notice != null) Padding(padding: const EdgeInsets.only(bottom: 12), child: Text(notice, style: const TextStyle(color: Color(0xFFB91C1C), fontWeight: FontWeight.w600))),
                          TextFormField(
                            controller: _email,
                            keyboardType: TextInputType.emailAddress,
                            textInputAction: TextInputAction.next,
                            autofillHints: kIsWeb ? null : const [AutofillHints.email],
                            onChanged: (_) => setState(() {}),
                            decoration: InputDecoration(
                              labelText: 'Email',
                              prefixIcon: const Icon(Icons.mail_outline, color: kSubtle),
                              suffixIcon: _emailOk ? const Icon(Icons.check_circle, color: kTeal) : null,
                            ),
                            validator: (v) {
                              final t = (v ?? '').trim();
                              if (t.isEmpty) return 'Email is required';
                              if (!_emailRe.hasMatch(t)) return 'Enter a valid email, e.g. name@example.com';
                              return null;
                            },
                          ),
                          const SizedBox(height: 16),
                          TextFormField(
                            controller: _password,
                            obscureText: _hide,
                            autofillHints: kIsWeb ? null : const [AutofillHints.password],
                            decoration: InputDecoration(
                              labelText: 'Password',
                              prefixIcon: const Icon(Icons.lock_outline, color: kSubtle),
                              suffixIcon: IconButton(icon: Icon(_hide ? Icons.visibility : Icons.visibility_off, color: kSubtle), onPressed: () => setState(() => _hide = !_hide)),
                            ),
                            validator: (v) => (v == null || v.isEmpty) ? 'Password is required' : null,
                            onFieldSubmitted: (_) => _submit(),
                          ),
                          Align(
                            alignment: Alignment.centerRight,
                            child: TextButton(
                              style: TextButton.styleFrom(foregroundColor: kTeal, textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                              onPressed: _busy ? null : () => Navigator.push(context, MaterialPageRoute(builder: (_) => ForgotPasswordScreen(email: _email.text))),
                              child: const Text('Forgot your password?'),
                            ),
                          ),
                          const Spacer(),
                          const SizedBox(height: 12),
                          FilledButton(
                            onPressed: _busy ? null : _submit,
                            child: _busy ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white)) : const Text('Sign in'),
                          ),
                          const SizedBox(height: 8),
                          Center(
                            child: TextButton(
                              onPressed: _busy ? null : () => Navigator.push(context, MaterialPageRoute(builder: (_) => const RegisterScreen())),
                              child: const Text.rich(TextSpan(children: [
                                TextSpan(text: 'New here? ', style: TextStyle(color: kMuted)),
                                TextSpan(text: 'Create an account', style: TextStyle(color: kTeal, fontWeight: FontWeight.w800)),
                              ])),
                            ),
                          ),
                          const SizedBox(height: 16),
                          const CopyrightFooter(),
                        ]),
                      ),
                    ),
                  ),
                ),
              );
            }),
          ),
        ),
      ]),
    );
  }
}
