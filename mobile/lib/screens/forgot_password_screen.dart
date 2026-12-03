import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/session.dart';
import '../widgets/common.dart';

/// Step 1: ask for a code by email. Step 2: type the code and choose a new password.
class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key, this.email = ''});
  final String email;

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final _form = GlobalKey<FormState>();
  late final TextEditingController _email = TextEditingController(text: widget.email);
  final _code = TextEditingController();
  final _password = TextEditingController();
  bool _codeSent = false;
  bool _busy = false;

  @override
  void dispose() {
    _email.dispose();
    _code.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    final api = context.read<Session>().api;
    setState(() => _busy = true);
    try {
      if (!_codeSent) {
        await api.post('/auth/password-reset/request', data: {'email': _email.text.trim(), 'account_type': 'patient'});
        if (!mounted) return;
        setState(() => _codeSent = true);
        showMessage(context, 'If that email has an account, we have sent a reset code.');
      } else {
        await api.post('/auth/password-reset/confirm', data: {
          'email': _email.text.trim(),
          'account_type': 'patient',
          'code': _code.text.trim(),
          'new_password': _password.text,
        });
        if (!mounted) return;
        final messenger = ScaffoldMessenger.of(context);
        Navigator.pop(context);
        messenger.showSnackBar(const SnackBar(content: Text('Password changed. Please sign in.')));
      }
    } catch (e) {
      if (mounted) showMessage(context, errorText(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Reset password')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Form(
            key: _form,
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text(_codeSent ? 'Enter the code we emailed you and choose a new password.' : 'Enter your email and we will send you a code.'),
              const SizedBox(height: 16),
              TextFormField(
                controller: _email,
                enabled: !_codeSent,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(labelText: 'Email'),
                validator: (v) => (v == null || !v.contains('@')) ? 'Enter your email' : null,
              ),
              if (_codeSent) ...[
                const SizedBox(height: 12),
                TextFormField(
                  controller: _code,
                  textCapitalization: TextCapitalization.characters,
                  decoration: const InputDecoration(labelText: 'Code from the email'),
                  validator: (v) => (v == null || v.trim().length < 6) ? 'Enter the code' : null,
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _password,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'New password (8+ characters)'),
                  validator: (v) => (v == null || v.length < 8) ? 'At least 8 characters' : null,
                ),
              ],
              const SizedBox(height: 20),
              FilledButton(
                onPressed: _busy ? null : _submit,
                child: _busy ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(strokeWidth: 2)) : Text(_codeSent ? 'Change password' : 'Send code'),
              ),
              if (_codeSent) TextButton(onPressed: _busy ? null : () => setState(() => _codeSent = false), child: const Text('Use a different email or send a new code')),
            ]),
          ),
        ),
      ),
    );
  }
}
