import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'core/session.dart';
import 'core/theme.dart';
import 'screens/shell.dart';
import 'screens/welcome_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(ChangeNotifierProvider(create: (_) => Session()..init(), child: const ClinicConnectApp()));
}

class ClinicConnectApp extends StatelessWidget {
  const ClinicConnectApp({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<Session>();
    return MaterialApp(
      title: 'ClinicConnect',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(),
      home: switch (auth.state) {
        AuthState.loading => const Scaffold(body: Center(child: CircularProgressIndicator())),
        AuthState.signedOut => const WelcomeScreen(),
        AuthState.signedIn => const Shell(),
      },
    );
  }
}
