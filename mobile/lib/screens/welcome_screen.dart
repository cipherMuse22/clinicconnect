import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/session.dart';
import '../core/theme.dart';
import 'about_screen.dart';
import 'login_screen.dart';
import 'register_screen.dart';

/// The public front door of the app, like the website homepage: about, services, how it works and the
/// clinics. People sign in or create an account from here to book and check in.
class WelcomeScreen extends StatelessWidget {
  const WelcomeScreen({super.key});

  void _signIn(BuildContext context) => Navigator.push(context, MaterialPageRoute(builder: (_) => const LoginScreen()));
  void _register(BuildContext context) {
    // Sign in sits underneath, so finishing sign-up lands on it with the success message.
    final nav = Navigator.of(context);
    nav.push(MaterialPageRoute(builder: (_) => const LoginScreen()));
    nav.push(MaterialPageRoute(builder: (_) => const RegisterScreen()));
  }

  @override
  Widget build(BuildContext context) {
    final notice = context.watch<Session>().notice;
    return Scaffold(
      appBar: AppBar(
        titleSpacing: 16,
        title: const Row(children: [
          Icon(Icons.local_hospital, color: kTeal),
          SizedBox(width: 8),
          Text.rich(TextSpan(children: [
            TextSpan(text: 'Clinic', style: TextStyle(fontWeight: FontWeight.w500)),
            TextSpan(text: 'Connect', style: TextStyle(fontWeight: FontWeight.w900, color: kTeal)),
          ])),
        ]),
        actions: [
          TextButton(onPressed: () => _signIn(context), child: const Text('Sign in', style: TextStyle(fontWeight: FontWeight.w800))),
          const SizedBox(width: 8),
        ],
      ),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 760),
          child: Column(children: [
            if (notice != null)
              Container(
                width: double.infinity,
                margin: const EdgeInsets.fromLTRB(16, 4, 16, 0),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: const Color(0xFFFEF2F2), borderRadius: BorderRadius.circular(12), border: Border.all(color: const Color(0xFFFECACA))),
                child: Text(notice, style: const TextStyle(color: Color(0xFFB91C1C), fontWeight: FontWeight.w600)),
              ),
            const Expanded(child: AboutScreen(publicView: true)),
          ]),
        ),
      ),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(color: Colors.white, border: Border(top: BorderSide(color: kBorder))),
        child: SafeArea(
          top: false,
          child: Center(
            heightFactor: 1,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 760),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
                child: Row(children: [
                  Expanded(child: OutlinedButton(onPressed: () => _register(context), child: const Text('Create account'))),
                  const SizedBox(width: 12),
                  Expanded(child: FilledButton(onPressed: () => _signIn(context), child: const Text('Sign in'))),
                ]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
