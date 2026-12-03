import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/api_client.dart';
import '../core/session.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../widgets/common.dart';

/// Live queue position. Refreshes itself every 15 seconds.
class QueueScreen extends StatefulWidget {
  const QueueScreen({super.key});

  @override
  State<QueueScreen> createState() => _QueueScreenState();
}

class _QueueScreenState extends State<QueueScreen> {
  QueueStatus? _q;
  String? _error;
  bool _notCheckedIn = false;
  bool _loading = true;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _refresh();
    _timer = Timer.periodic(const Duration(seconds: 15), (_) => _refresh());
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _refresh() async {
    try {
      final d = await context.read<Session>().api.get('/me/queue');
      if (!mounted) return;
      setState(() {
        _q = QueueStatus.fromJson(d as Map<String, dynamic>);
        _error = null;
        _notCheckedIn = false;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        if (e.statusCode == 404) {
          _notCheckedIn = true;
          _q = null;
        } else {
          _error = e.message;
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    Widget body;
    if (_loading) {
      body = const Center(child: CircularProgressIndicator());
    } else if (_notCheckedIn) {
      body = const EmptyView(icon: Icons.hourglass_empty, text: "You are not in a queue today. Check in when you arrive at the clinic.");
    } else if (_q == null) {
      body = ErrorView(message: _error ?? 'Could not load your queue position.', onRetry: _refresh);
    } else {
      body = _content(context, _q!);
    }
    return Scaffold(appBar: AppBar(title: const Text('Your queue')), body: body);
  }

  Widget _content(BuildContext context, QueueStatus q) {
    final called = q.status == 'called';
    return RefreshIndicator(
      onRefresh: _refresh,
      child: ListView(padding: const EdgeInsets.all(20), children: [
        Text(q.branchName, textAlign: TextAlign.center, style: const TextStyle(color: kNavy, fontSize: 17, fontWeight: FontWeight.w700)),
        Text(q.serviceName, textAlign: TextAlign.center, style: const TextStyle(color: kMuted)),
        const SizedBox(height: 20),
        TicketCard(q: q, large: true),
        const SizedBox(height: 16),
        JourneyTracker(status: q.status),
        const SizedBox(height: 16),
        if (called)
          const SizedBox.shrink()
        else if (q.status == 'waiting') ...[
          Row(children: [
            Expanded(child: _Stat(icon: Icons.groups_outlined, value: '${q.peopleAhead}', label: q.peopleAhead == 1 ? 'person ahead' : 'people ahead')),
            const SizedBox(width: 12),
            Expanded(child: _Stat(icon: Icons.timer_outlined, value: '~${q.waitMinutes}', label: 'minutes')),
          ]),
          if (q.note.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 10), child: Text(q.note, textAlign: TextAlign.center, style: const TextStyle(color: kMuted, fontSize: 13))),
        ],
        const SizedBox(height: 20),
        Text('Reference ${q.reference}', textAlign: TextAlign.center, style: const TextStyle(color: kMuted)),
        const SizedBox(height: 4),
        const Text('Updates automatically every 15 seconds.', textAlign: TextAlign.center, style: TextStyle(color: kSubtle, fontSize: 12)),
      ]),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.icon, required this.value, required this.label});
  final IconData icon;
  final String value, label;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(children: [
          Icon(icon, color: kTeal),
          const SizedBox(height: 6),
          Text(value, style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: kNavy)),
          Text(label, style: const TextStyle(color: kMuted, fontSize: 13)),
        ]),
      ),
    );
  }
}
