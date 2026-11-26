import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:ffmpeg_kit_flutter_min_gpl/ffmpeg_kit.dart';
import 'package:ffmpeg_kit_flutter_min_gpl/return_code.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:http/http.dart' as http;
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:sqflite/sqflite.dart';

const String defaultCloudBaseUrl =
    'https://ais-pre-zkhpwnvpkc2qu23dcikvax-393090804275.asia-northeast1.run.app';

enum SyncState { synced, syncPending, offline, syncError }

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await StudioDatabase.instance.init();
  await NotificationService.instance.init();
  runApp(const AnimalByteApp());
}

class NotificationService {
  NotificationService._();
  static final instance = NotificationService._();
  final _plugin = FlutterLocalNotificationsPlugin();

  Future<void> init() async {
    const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
    await _plugin.initialize(const InitializationSettings(android: androidInit));
  }

  Future<void> notify(String title, String body) async {
    const details = NotificationDetails(
      android: AndroidNotificationDetails(
        'animal_byte_renders',
        'Render Exports & Sync',
        importance: Importance.high,
        priority: Priority.high,
      ),
    );
    await _plugin.show(DateTime.now().millisecondsSinceEpoch % 100000, title, body, details);
  }
}

class StudioProject {
  String id;
  String title;
  String species;
  String topic;
  String mode; // auto | manual | hybrid
  String language; // en | hi
  String aspectRatio; // 9:16 | 16:9 | 1:1
  int targetDurationSec;
  String colorPreset;
  List<Map<String, dynamic>> clips;
  String script;
  String subtitleText;
  int version;
  String updatedAt;

  StudioProject({
    required this.id,
    required this.title,
    required this.species,
    required this.topic,
    required this.mode,
    required this.language,
    required this.aspectRatio,
    this.targetDurationSec = 30,
    this.colorPreset = 'natural',
    required this.clips,
    required this.script,
    this.subtitleText = '',
    this.version = 1,
    required this.updatedAt,
  });

  Map<String, dynamic> toRow() => {
        'id': id,
        'title': title,
        'species': species,
        'topic': topic,
        'mode': mode,
        'language': language,
        'aspect_ratio': aspectRatio,
        'target_duration_sec': targetDurationSec,
        'color_preset': colorPreset,
        'clips_json': jsonEncode(clips),
        'script': script,
        'subtitle_text': subtitleText,
        'version': version,
        'updated_at': updatedAt,
      };

  static StudioProject fromRow(Map<String, dynamic> row) => StudioProject(
        id: row['id'] as String,
        title: row['title'] as String,
        species: row['species'] as String,
        topic: row['topic'] as String,
        mode: row['mode'] as String,
        language: row['language'] as String,
        aspectRatio: row['aspect_ratio'] as String,
        targetDurationSec: (row['target_duration_sec'] as int?) ?? 30,
        colorPreset: (row['color_preset'] as String?) ?? 'natural',
        clips: (jsonDecode(row['clips_json'] as String) as List).cast<Map<String, dynamic>>(),
        script: row['script'] as String,
        subtitleText: (row['subtitle_text'] as String?) ?? '',
        version: (row['version'] as int?) ?? 1,
        updatedAt: row['updated_at'] as String,
      );

  Map<String, dynamic> toSyncPayload() => {
        'title': title,
        'species': species,
        'topic': topic,
        'mode': mode,
        'language': language,
        'aspectRatio': aspectRatio,
        'fps': 30,
        'durationSec': targetDurationSec,
        'colorGrade': {
          'presetId': colorPreset,
          'brightness': colorPreset == 'golden' ? 0.04 : 0.0,
          'contrast': colorPreset == 'crisp' ? 1.15 : 1.05,
          'saturation': colorPreset == 'jungle' ? 1.25 : 1.1,
          'exposure': 0.0,
          'warmth': colorPreset == 'golden' ? 0.25 : 0.0,
          'vignette': 0.2,
        },
        'timeline': {
          'tracks': [
            {
              'id': 'track-v1',
              'name': 'V1 Main Video',
              'type': 'video',
              'muted': false,
              'locked': false,
              'volume': 1,
              'clips': clips,
            },
          ],
          'totalDurationSec': targetDurationSec,
        },
        'aiContent': {
          'engine': 'offline-template',
          'species': species,
          'topic': topic,
          'language': language,
          'hook': title,
          'facts': [script],
          'documentaryScript': script,
          'voiceoverScript': script,
          'scenes': [],
          'subtitles': subtitleText.isNotEmpty
              ? [
                  {'id': 'sub-1', 'startSec': 0, 'endSec': targetDurationSec, 'text': subtitleText}
                ]
              : [],
          'seoTitle': title,
          'seoDescription': script,
          'tags': ['wildlife', species.toLowerCase()],
          'hashtags': ['#AnimalByteAI', '#Wildlife'],
          'thumbnailConcept': '$species in natural habitat',
          'generatedAt': updatedAt,
        },
      };
}

class StudioDatabase {
  StudioDatabase._();
  static final instance = StudioDatabase._();
  late Database _db;

  Future<void> init() async {
    final dbDir = await getDatabasesPath();
    _db = await openDatabase(
      p.join(dbDir, 'animal_byte_mobile.db'),
      version: 2,
      onCreate: (db, _) async {
        await db.execute('''
          CREATE TABLE projects (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            species TEXT NOT NULL,
            topic TEXT NOT NULL,
            mode TEXT NOT NULL,
            language TEXT NOT NULL,
            aspect_ratio TEXT NOT NULL,
            target_duration_sec INTEGER NOT NULL DEFAULT 30,
            color_preset TEXT NOT NULL DEFAULT 'natural',
            clips_json TEXT NOT NULL,
            script TEXT NOT NULL,
            subtitle_text TEXT NOT NULL DEFAULT '',
            version INTEGER NOT NULL DEFAULT 1,
            updated_at TEXT NOT NULL
          )
        ''');
        await db.execute('''
          CREATE TABLE sync_queue (
            mutation_id TEXT PRIMARY KEY,
            entity TEXT NOT NULL,
            action TEXT NOT NULL,
            entity_id TEXT NOT NULL,
            payload_json TEXT,
            client_updated_at TEXT NOT NULL
          )
        ''');
        await db.execute('''
          CREATE TABLE session_meta (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
          )
        ''');
      },
      onUpgrade: (db, oldVersion, newVersion) async {
        if (oldVersion < 2) {
          await db.execute('ALTER TABLE projects ADD COLUMN target_duration_sec INTEGER NOT NULL DEFAULT 30');
          await db.execute("ALTER TABLE projects ADD COLUMN color_preset TEXT NOT NULL DEFAULT 'natural'");
          await db.execute("ALTER TABLE projects ADD COLUMN subtitle_text TEXT NOT NULL DEFAULT ''");
          await db.execute('ALTER TABLE projects ADD COLUMN version INTEGER NOT NULL DEFAULT 1');
          await db.execute('''
            CREATE TABLE IF NOT EXISTS sync_queue (
              mutation_id TEXT PRIMARY KEY,
              entity TEXT NOT NULL,
              action TEXT NOT NULL,
              entity_id TEXT NOT NULL,
              payload_json TEXT,
              client_updated_at TEXT NOT NULL
            )
          ''');
          await db.execute('''
            CREATE TABLE IF NOT EXISTS session_meta (
              key TEXT PRIMARY KEY,
              value TEXT NOT NULL
            )
          ''');
        }
      },
    );
  }

  Future<String?> getMeta(String key) async {
    final rows = await _db.query('session_meta', where: 'key = ?', whereArgs: [key], limit: 1);
    return rows.isEmpty ? null : rows.first['value'] as String;
  }

  Future<void> setMeta(String key, String value) async {
    await _db.insert('session_meta', {'key': key, 'value': value}, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  Future<void> clearSession() async {
    await _db.delete('session_meta', where: 'key IN (?, ?)', whereArgs: ['auth_token', 'user_email']);
  }

  Future<List<StudioProject>> getProjects() async {
    final rows = await _db.query('projects', orderBy: 'updated_at DESC');
    return rows.map(StudioProject.fromRow).toList();
  }

  Future<void> upsertProjectLocal(StudioProject project, {bool queueMutation = true}) async {
    project.updatedAt = DateTime.now().toUtc().toIso8601String();
    await _db.insert('projects', project.toRow(), conflictAlgorithm: ConflictAlgorithm.replace);
    if (queueMutation) {
      await _enqueueMutation('project', 'upsert', project.id, project.toSyncPayload(), project.updatedAt);
    }
  }

  Future<void> deleteProjectLocal(String id, {bool queueMutation = true}) async {
    await _db.delete('projects', where: 'id = ?', whereArgs: [id]);
    if (queueMutation) {
      await _enqueueMutation('project', 'delete', id, null, DateTime.now().toUtc().toIso8601String());
    }
  }

  Future<void> _enqueueMutation(
    String entity,
    String action,
    String entityId,
    Map<String, dynamic>? payload,
    String clientUpdatedAt,
  ) async {
    await _db.delete('sync_queue', where: 'entity = ? AND entity_id = ?', whereArgs: [entity, entityId]);
    final mutId = 'and-${DateTime.now().millisecondsSinceEpoch}-${entityId.hashCode.abs()}';
    await _db.insert('sync_queue', {
      'mutation_id': mutId,
      'entity': entity,
      'action': action,
      'entity_id': entityId,
      'payload_json': payload == null ? null : jsonEncode(payload),
      'client_updated_at': clientUpdatedAt,
    });
  }

  Future<List<Map<String, dynamic>>> getQueuedMutations() async {
    return _db.query('sync_queue', orderBy: 'client_updated_at ASC');
  }

  Future<void> clearQueuedMutations() async {
    await _db.delete('sync_queue');
  }
}

class CloudSyncClient {
  static Future<String> getBaseUrl() async {
    return (await StudioDatabase.instance.getMeta('cloud_url')) ?? defaultCloudBaseUrl;
  }

  static Future<Map<String, dynamic>> authenticate({
    required String baseUrl,
    required String email,
    required String password,
    String? name,
    required bool isRegister,
  }) async {
    final uri = Uri.parse('$baseUrl/api/auth/${isRegister ? 'register' : 'login'}');
    final res = await http
        .post(
          uri,
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'email': email.trim(),
            'password': password,
            if (isRegister) 'name': (name ?? 'Creator').trim(),
          }),
        )
        .timeout(const Duration(seconds: 15));
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception(body['error'] ?? 'Authentication failed (${res.statusCode})');
    }
    await StudioDatabase.instance.setMeta('cloud_url', baseUrl);
    await StudioDatabase.instance.setMeta('auth_token', body['token'] as String);
    await StudioDatabase.instance.setMeta('user_email', email.trim());
    return body;
  }

  static Future<SyncState> syncNow() async {
    final token = await StudioDatabase.instance.getMeta('auth_token');
    if (token == null || token.isEmpty) return SyncState.offline;
    final baseUrl = await getBaseUrl();

    try {
      final queue = await StudioDatabase.instance.getQueuedMutations();
      if (queue.isNotEmpty) {
        final mutations = queue
            .map((q) => {
                  'mutationId': q['mutation_id'],
                  'entity': q['entity'],
                  'action': q['action'],
                  'id': q['entity_id'],
                  'clientUpdatedAt': q['client_updated_at'],
                  'originDevice': 'android',
                  if (q['payload_json'] != null) 'payload': jsonDecode(q['payload_json'] as String),
                })
            .toList();

        final pushRes = await http
            .post(
              Uri.parse('$baseUrl/api/sync/push'),
              headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer $token',
              },
              body: jsonEncode({'mutations': mutations}),
            )
            .timeout(const Duration(seconds: 20));
        if (pushRes.statusCode == 401) return SyncState.syncError;
        if (pushRes.statusCode >= 200 && pushRes.statusCode < 300) {
          await StudioDatabase.instance.clearQueuedMutations();
        } else {
          return SyncState.syncError;
        }
      }

      final pullRes = await http
          .get(
            Uri.parse('$baseUrl/api/sync/pull'),
            headers: {'Authorization': 'Bearer $token'},
          )
          .timeout(const Duration(seconds: 20));
      if (pullRes.statusCode == 401) return SyncState.syncError;
      if (pullRes.statusCode < 200 || pullRes.statusCode >= 300) return SyncState.syncError;

      final data = jsonDecode(pullRes.body) as Map<String, dynamic>;
      final remoteProjects = (data['projects'] as List?) ?? [];
      for (final raw in remoteProjects) {
        final m = raw as Map<String, dynamic>;
        final ai = m['aiContent'] as Map<String, dynamic>?;
        final timeline = m['timeline'] as Map<String, dynamic>?;
        final tracks = (timeline?['tracks'] as List?) ?? [];
        final v1Clips = tracks.isNotEmpty ? ((tracks.first as Map<String, dynamic>)['clips'] as List? ?? []) : [];
        final cg = m['colorGrade'] as Map<String, dynamic>?;
        final proj = StudioProject(
          id: m['id'] as String,
          title: (m['title'] as String?) ?? 'Untitled',
          species: (m['species'] as String?) ?? 'Wildlife',
          topic: (m['topic'] as String?) ?? 'Documentary',
          mode: (m['mode'] as String?) ?? 'hybrid',
          language: (m['language'] as String?) ?? 'en',
          aspectRatio: (m['aspectRatio'] as String?) ?? '9:16',
          targetDurationSec: ((m['durationSec'] as num?)?.round() ?? 30).clamp(15, 60),
          colorPreset: (cg?['presetId'] as String?) ?? 'natural',
          clips: v1Clips.cast<Map<String, dynamic>>(),
          script: (ai?['documentaryScript'] as String?) ?? '',
          version: (m['version'] as int?) ?? 1,
          updatedAt: (m['updatedAt'] as String?) ?? DateTime.now().toUtc().toIso8601String(),
        );
        await StudioDatabase.instance.upsertProjectLocal(proj, queueMutation: false);
      }
      await StudioDatabase.instance.setMeta('last_sync', (data['serverTimestamp'] as String?) ?? DateTime.now().toUtc().toIso8601String());
      return SyncState.synced;
    } on SocketException {
      return SyncState.offline;
    } on TimeoutException {
      return SyncState.offline;
    } catch (_) {
      return SyncState.syncError;
    }
  }
}

class AnimalByteApp extends StatelessWidget {
  const AnimalByteApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'ANIMAL BYTE AI',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark().copyWith(
        scaffoldBackgroundColor: const Color(0xFF090B0A),
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFF10B981),
          surface: Color(0xFF111513),
        ),
      ),
      home: const StudioRootScreen(),
    );
  }
}

class StudioRootScreen extends StatefulWidget {
  const StudioRootScreen({super.key});

  @override
  State<StudioRootScreen> createState() => _StudioRootScreenState();
}

class _StudioRootScreenState extends State<StudioRootScreen> {
  bool _checking = true;
  bool _authenticated = false;
  String _cloudUrl = defaultCloudBaseUrl;
  String? _userEmail;

  @override
  void initState() {
    super.initState();
    _restoreSession();
  }

  Future<void> _restoreSession() async {
    final token = await StudioDatabase.instance.getMeta('auth_token');
    final email = await StudioDatabase.instance.getMeta('user_email');
    final url = await CloudSyncClient.getBaseUrl();
    if (!mounted) return;
    setState(() {
      _cloudUrl = url;
      _userEmail = email;
      _authenticated = (token != null && token.isNotEmpty) || (email != null && email.isNotEmpty);
      _checking = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_checking) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (!_authenticated) {
      return MobileAuthScreen(
        initialCloudUrl: _cloudUrl,
        onSignedIn: () => _restoreSession(),
      );
    }
    return StudioHomeScreen(
      userEmail: _userEmail ?? 'creator@animalbyte.studio',
      cloudUrl: _cloudUrl,
      onSignedOut: () async {
        await StudioDatabase.instance.clearSession();
        if (!mounted) return;
        setState(() => _authenticated = false);
      },
    );
  }
}

class MobileAuthScreen extends StatefulWidget {
  final String initialCloudUrl;
  final VoidCallback onSignedIn;

  const MobileAuthScreen({super.key, required this.initialCloudUrl, required this.onSignedIn});

  @override
  State<MobileAuthScreen> createState() => _MobileAuthScreenState();
}

class _MobileAuthScreenState extends State<MobileAuthScreen> {
  late final TextEditingController _urlCtrl;
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  bool _isRegister = false;
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _urlCtrl = TextEditingController(text: widget.initialCloudUrl);
  }

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final cleanUrl = _urlCtrl.text.trim().replaceAll(RegExp(r'/+$'), '');
      if (!cleanUrl.startsWith('https://')) {
        throw Exception('Cloud Server URL must use HTTPS for cross-network sync.');
      }
      await CloudSyncClient.authenticate(
        baseUrl: cleanUrl,
        email: _emailCtrl.text,
        password: _passCtrl.text,
        name: _nameCtrl.text,
        isRegister: _isRegister,
      );
      widget.onSignedIn();
    } catch (e) {
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            const SizedBox(height: 24),
            const Text('ANIMAL BYTE AI', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: Color(0xFF10B981))),
            const SizedBox(height: 6),
            const Text('Cross-Network Cloud Sync Studio', style: TextStyle(fontSize: 15, color: Colors.white70)),
            const SizedBox(height: 24),
            if (_error != null)
              Container(
                padding: const EdgeInsets.all(12),
                margin: const EdgeInsets.only(bottom: 16),
                decoration: BoxDecoration(color: Colors.red.withOpacity(0.15), borderRadius: BorderRadius.circular(8)),
                child: Text(_error!, style: const TextStyle(color: Colors.redAccent, fontSize: 12)),
              ),
            TextField(
              controller: _urlCtrl,
              decoration: const InputDecoration(labelText: 'Cloud HTTPS URL', border: OutlineInputBorder()),
            ),
            const SizedBox(height: 12),
            if (_isRegister) ...[
              TextField(
                controller: _nameCtrl,
                decoration: const InputDecoration(labelText: 'Creator Name', border: OutlineInputBorder()),
              ),
              const SizedBox(height: 12),
            ],
            TextField(
              controller: _emailCtrl,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(labelText: 'Email Address', border: OutlineInputBorder()),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _passCtrl,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'Password', border: OutlineInputBorder()),
            ),
            const SizedBox(height: 20),
            ElevatedButton(
              onPressed: _busy ? null : _submit,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF059669),
                foregroundColor: Colors.white,
                minimumSize: const Size.fromHeight(48),
              ),
              child: Text(_busy ? 'Connecting...' : (_isRegister ? 'Create Cloud Account' : 'Sign In & Sync')),
            ),
            TextButton(
              onPressed: () => setState(() => _isRegister = !_isRegister),
              child: Text(_isRegister ? 'Already have an account? Sign In' : 'Need a new studio account? Register'),
            ),
          ],
        ),
      ),
    );
  }
}

class StudioHomeScreen extends StatefulWidget {
  final String userEmail;
  final String cloudUrl;
  final VoidCallback onSignedOut;

  const StudioHomeScreen({
    super.key,
    required this.userEmail,
    required this.cloudUrl,
    required this.onSignedOut,
  });

  @override
  State<StudioHomeScreen> createState() => _StudioHomeScreenState();
}

class _StudioHomeScreenState extends State<StudioHomeScreen> {
  int _tabIndex = 0;
  List<StudioProject> _projects = [];
  StudioProject? _activeProject;
  SyncState _syncState = SyncState.synced;
  int _pendingCount = 0;
  Timer? _syncTimer;

  @override
  void initState() {
    super.initState();
    _loadAndSync();
    _syncTimer = Timer.periodic(const Duration(seconds: 45), (_) => _runSync());
  }

  @override
  void dispose() {
    _syncTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadAndSync() async {
    await _loadProjects();
    await _runSync();
  }

  Future<void> _loadProjects() async {
    final list = await StudioDatabase.instance.getProjects();
    final queue = await StudioDatabase.instance.getQueuedMutations();
    if (!mounted) return;
    setState(() {
      _projects = list;
      _pendingCount = queue.length;
      if (queue.isNotEmpty && _syncState == SyncState.synced) {
        _syncState = SyncState.syncPending;
      }
      _activeProject ??= list.isNotEmpty ? list.first : null;
    });
  }

  Future<void> _runSync() async {
    final res = await CloudSyncClient.syncNow();
    final list = await StudioDatabase.instance.getProjects();
    final queue = await StudioDatabase.instance.getQueuedMutations();
    if (!mounted) return;
    setState(() {
      _syncState = queue.isNotEmpty && res != SyncState.offline ? SyncState.syncPending : res;
      _pendingCount = queue.length;
      _projects = list;
      _activeProject ??= list.isNotEmpty ? list.first : null;
    });
  }

  void _openInEditor(StudioProject proj) {
    setState(() {
      _activeProject = proj;
      _tabIndex = 2;
    });
  }

  String get _syncLabel {
    switch (_syncState) {
      case SyncState.synced:
        return 'Synced';
      case SyncState.syncPending:
        return 'Sync Pending ($_pendingCount)';
      case SyncState.offline:
        return 'Offline';
      case SyncState.syncError:
        return 'Sync Error';
    }
  }

  @override
  Widget build(BuildContext context) {
    final screens = [
      DashboardMobileTab(projects: _projects, onOpenProject: _openInEditor, onCreateAuto: () => setState(() => _tabIndex = 1)),
      AutoCreateMobileTab(onCreated: (proj, openEditor) async {
        await StudioDatabase.instance.upsertProjectLocal(proj);
        await _loadProjects();
        unawaited(_runSync());
        if (openEditor) _openInEditor(proj);
      }),
      ManualEditorMobileTab(
        project: _activeProject,
        onSave: (proj) async {
          await StudioDatabase.instance.upsertProjectLocal(proj);
          await _loadProjects();
          unawaited(_runSync());
        },
      ),
      ProjectsMobileTab(
        projects: _projects,
        userEmail: widget.userEmail,
        cloudUrl: widget.cloudUrl,
        syncLabel: _syncLabel,
        onSyncNow: _runSync,
        onOpen: _openInEditor,
        onDelete: (id) async {
          await StudioDatabase.instance.deleteProjectLocal(id);
          await _loadProjects();
          unawaited(_runSync());
        },
        onSignOut: widget.onSignedOut,
      ),
    ];

    return Scaffold(
      appBar: AppBar(
        backgroundColor: const Color(0xFF0D100F),
        title: const Text('ANIMAL BYTE AI', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 17)),
        actions: [
          TextButton.icon(
            onPressed: _runSync,
            icon: Icon(
              _syncState == SyncState.offline ? Icons.cloud_off : Icons.cloud_done,
              size: 16,
              color: _syncState == SyncState.synced ? const Color(0xFF10B981) : Colors.amber,
            ),
            label: Text(_syncLabel, style: const TextStyle(fontSize: 12, color: Colors.white70)),
          ),
        ],
      ),
      body: SafeArea(child: screens[_tabIndex]),
      bottomNavigationBar: NavigationBar(
        backgroundColor: const Color(0xFF0D100F),
        selectedIndex: _tabIndex,
        onDestinationSelected: (i) => setState(() => _tabIndex = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.dashboard_outlined), label: 'Dashboard'),
          NavigationDestination(icon: Icon(Icons.auto_awesome), label: 'Auto'),
          NavigationDestination(icon: Icon(Icons.content_cut), label: 'Editor'),
          NavigationDestination(icon: Icon(Icons.folder_outlined), label: 'Sync & Files'),
        ],
      ),
    );
  }
}

class DashboardMobileTab extends StatelessWidget {
  final List<StudioProject> projects;
  final void Function(StudioProject) onOpenProject;
  final VoidCallback onCreateAuto;

  const DashboardMobileTab({
    super.key,
    required this.projects,
    required this.onOpenProject,
    required this.onCreateAuto,
  });

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: const Color(0xFF111513),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: Colors.white12),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Cross-Device Mobile Studio', style: TextStyle(color: Color(0xFF10B981), fontSize: 12, fontWeight: FontWeight.w600)),
              const SizedBox(height: 6),
              const Text('Create Anywhere. Sync Over HTTPS.', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
              const SizedBox(height: 12),
              ElevatedButton.icon(
                onPressed: onCreateAuto,
                style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF059669), foregroundColor: Colors.white),
                icon: const Icon(Icons.add),
                label: const Text('Create in Auto / Hybrid Mode'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        Text('Synced & Local Projects (${projects.length})', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
        const SizedBox(height: 10),
        for (final proj in projects)
          Card(
            color: const Color(0xFF111513),
            child: ListTile(
              title: Text(proj.title),
              subtitle: Text('${proj.species} · ${proj.mode.toUpperCase()} · ${proj.aspectRatio} · ${proj.targetDurationSec}s'),
              trailing: FilledButton(onPressed: () => onOpenProject(proj), child: const Text('Edit')),
            ),
          ),
      ],
    );
  }
}

class AutoCreateMobileTab extends StatefulWidget {
  final Future<void> Function(StudioProject, bool openEditor) onCreated;
  const AutoCreateMobileTab({super.key, required this.onCreated});

  @override
  State<AutoCreateMobileTab> createState() => _AutoCreateMobileTabState();
}

class _AutoCreateMobileTabState extends State<AutoCreateMobileTab> {
  final _speciesCtrl = TextEditingController(text: 'Royal Bengal Tiger');
  final _topicCtrl = TextEditingController(text: 'Silent Ambush Camouflage');
  String _lang = 'en';
  String _aspect = '9:16';
  int _durationSec = 30;
  bool _generating = false;

  Future<void> _generate(String mode) async {
    setState(() => _generating = true);
    final species = _speciesCtrl.text.trim();
    final topic = _topicCtrl.text.trim();
    String script = _lang == 'hi'
        ? '$species: $topic पर आधारित $_durationSec सेकंड की वन्यजीव डॉक्यूमेंट्री स्क्रिप्ट।'
        : '$species documentary ($_durationSec s) exploring $topic in its wild habitat.';

    try {
      final token = await StudioDatabase.instance.getMeta('auth_token');
      final baseUrl = await CloudSyncClient.getBaseUrl();
      if (token != null && token.isNotEmpty) {
        final res = await http
            .post(
              Uri.parse('$baseUrl/api/ai/generate'),
              headers: {'Content-Type': 'application/json', 'Authorization': 'Bearer $token'},
              body: jsonEncode({
                'species': species,
                'topic': topic,
                'language': _lang,
                'engine': 'offline-template',
                'sceneCount': 4,
                'targetDurationSec': _durationSec,
              }),
            )
            .timeout(const Duration(seconds: 10));
        if (res.statusCode == 200) {
          final parsed = jsonDecode(res.body) as Map<String, dynamic>;
          final content = parsed['content'] as Map<String, dynamic>?;
          if (content?['documentaryScript'] is String) {
            script = content!['documentaryScript'] as String;
          }
        }
      }
    } catch (_) {
      // Offline engine fallback already initialized above
    }

    final proj = StudioProject(
      id: 'mob-${DateTime.now().millisecondsSinceEpoch}',
      title: '$species — $topic',
      species: species,
      topic: topic,
      mode: mode,
      language: _lang,
      aspectRatio: _aspect,
      targetDurationSec: _durationSec,
      clips: [],
      script: script,
      subtitleText: script.split('\n').first,
      updatedAt: DateTime.now().toUtc().toIso8601String(),
    );
    await widget.onCreated(proj, true);
    if (mounted) setState(() => _generating = false);
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('Auto & Hybrid Wildlife Mode', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
        const SizedBox(height: 14),
        TextField(controller: _speciesCtrl, decoration: const InputDecoration(labelText: 'Animal Species', border: OutlineInputBorder())),
        const SizedBox(height: 12),
        TextField(controller: _topicCtrl, decoration: const InputDecoration(labelText: 'Documentary Topic', border: OutlineInputBorder())),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: DropdownButtonFormField<String>(
                value: _lang,
                decoration: const InputDecoration(labelText: 'Language', border: OutlineInputBorder()),
                items: const [
                  DropdownMenuItem(value: 'en', child: Text('English')),
                  DropdownMenuItem(value: 'hi', child: Text('Hindi')),
                ],
                onChanged: (v) => setState(() => _lang = v ?? 'en'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: DropdownButtonFormField<String>(
                value: _aspect,
                decoration: const InputDecoration(labelText: 'Format', border: OutlineInputBorder()),
                items: const [
                  DropdownMenuItem(value: '9:16', child: Text('9:16 Shorts')),
                  DropdownMenuItem(value: '16:9', child: Text('16:9 Wide')),
                  DropdownMenuItem(value: '1:1', child: Text('1:1 Square')),
                ],
                onChanged: (v) => setState(() => _aspect = v ?? '9:16'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: DropdownButtonFormField<int>(
                value: _durationSec,
                decoration: const InputDecoration(labelText: 'Duration', border: OutlineInputBorder()),
                items: const [15, 30, 45, 60].map((s) => DropdownMenuItem(value: s, child: Text('${s}s'))).toList(),
                onChanged: (v) => setState(() => _durationSec = v ?? 30),
              ),
            ),
          ],
        ),
        const SizedBox(height: 20),
        ElevatedButton(
          onPressed: _generating ? null : () => _generate('hybrid'),
          style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF059669), foregroundColor: Colors.white, minimumSize: const Size.fromHeight(48)),
          child: Text(_generating ? 'Generating...' : 'Generate & Open in Manual Editor (Hybrid)'),
        ),
        const SizedBox(height: 10),
        OutlinedButton(
          onPressed: _generating ? null : () => _generate('auto'),
          style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
          child: const Text('Create Auto Mode Project'),
        ),
      ],
    );
  }
}

class ManualEditorMobileTab extends StatefulWidget {
  final StudioProject? project;
  final Future<void> Function(StudioProject) onSave;

  const ManualEditorMobileTab({super.key, required this.project, required this.onSave});

  @override
  State<ManualEditorMobileTab> createState() => _ManualEditorMobileTabState();
}

class _ManualEditorMobileTabState extends State<ManualEditorMobileTab> {
  bool _exporting = false;
  String _status = '';

  Future<void> _importPhoneMedia() async {
    final proj = widget.project;
    if (proj == null) return;
    final res = await FilePicker.platform.pickFiles(type: FileType.media, allowMultiple: true);
    if (res == null) return;
    for (final f in res.files) {
      if (f.path == null) continue;
      proj.clips.add({'name': f.name, 'path': f.path, 'durationSec': 5, 'trimStartSec': 0});
    }
    await widget.onSave(proj);
    setState(() => _status = 'Imported ${res.files.length} clip(s) from phone storage.');
  }

  Future<void> _exportMp4() async {
    final proj = widget.project;
    if (proj == null || proj.clips.isEmpty) {
      setState(() => _status = 'Import at least one clip from phone storage before exporting.');
      return;
    }
    setState(() {
      _exporting = true;
      _status = 'Rendering MP4 locally via FFmpegKit...';
    });

    final outDir = await getApplicationDocumentsDirectory();
    final outPath = p.join(outDir.path, '${proj.id}_export.mp4');
    final firstPath = proj.clips.first['path'] as String;
    final size = proj.aspectRatio == '9:16'
        ? '1080:1920'
        : proj.aspectRatio == '1:1'
            ? '1080:1080'
            : '1920:1080';

    final eqFilter = proj.colorPreset == 'golden'
        ? ',eq=brightness=0.04:contrast=1.08:saturation=1.15'
        : proj.colorPreset == 'jungle'
            ? ',eq=contrast=1.1:saturation=1.25'
            : proj.colorPreset == 'crisp'
                ? ',eq=contrast=1.18:saturation=1.05'
                : '';

    final cmd = '-y -i "$firstPath" -vf "scale=$size:force_original_aspect_ratio=increase,crop=$size$eqFilter" -c:v libx264 -preset veryfast -c:a aac "$outPath"';
    final session = await FFmpegKit.execute(cmd);
    final rc = await session.getReturnCode();

    if (ReturnCode.isSuccess(rc) && File(outPath).existsSync()) {
      await NotificationService.instance.notify('Export Complete', 'Saved ${p.basename(outPath)}');
      setState(() => _status = 'Exported successfully to $outPath');
    } else {
      setState(() => _status = 'FFmpeg export failed.');
    }
    setState(() => _exporting = false);
  }

  @override
  Widget build(BuildContext context) {
    final proj = widget.project;
    if (proj == null) {
      return const Center(child: Text('Open or create a project first.'));
    }

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(proj.title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
        const SizedBox(height: 6),
        Text('${proj.aspectRatio} · ${proj.targetDurationSec}s · ${proj.clips.length} clips', style: const TextStyle(color: Colors.white60)),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          value: proj.colorPreset,
          decoration: const InputDecoration(labelText: 'Color Grade Preset', border: OutlineInputBorder()),
          items: const [
            DropdownMenuItem(value: 'natural', child: Text('Natural Wildlife')),
            DropdownMenuItem(value: 'golden', child: Text('Golden Hour Savanna')),
            DropdownMenuItem(value: 'jungle', child: Text('Deep Jungle Emerald')),
            DropdownMenuItem(value: 'crisp', child: Text('Documentary Crisp')),
          ],
          onChanged: (v) async {
            if (v == null) return;
            proj.colorPreset = v;
            await widget.onSave(proj);
            setState(() {});
          },
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: ElevatedButton.icon(
                onPressed: _importPhoneMedia,
                icon: const Icon(Icons.photo_library_outlined),
                label: const Text('Import Media'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: ElevatedButton.icon(
                onPressed: _exporting ? null : _exportMp4,
                style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF059669), foregroundColor: Colors.white),
                icon: const Icon(Icons.download),
                label: Text(_exporting ? 'Rendering...' : 'Export MP4'),
              ),
            ),
          ],
        ),
        if (_status.isNotEmpty) ...[
          const SizedBox(height: 12),
          Text(_status, style: const TextStyle(color: Color(0xFF10B981), fontSize: 12)),
        ],
        const SizedBox(height: 20),
        const Text('Timeline Clips', style: TextStyle(fontWeight: FontWeight.w600)),
        const SizedBox(height: 8),
        for (int i = 0; i < proj.clips.length; i++)
          Card(
            color: const Color(0xFF161B18),
            child: ListTile(
              title: Text(proj.clips[i]['name'] as String),
              subtitle: Text('Duration: ${proj.clips[i]['durationSec']}s'),
              trailing: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  IconButton(
                    icon: const Icon(Icons.copy, size: 18),
                    onPressed: () async {
                      proj.clips.add(Map<String, dynamic>.from(proj.clips[i]));
                      await widget.onSave(proj);
                    },
                  ),
                  IconButton(
                    icon: const Icon(Icons.delete_outline, color: Colors.redAccent),
                    onPressed: () async {
                      proj.clips.removeAt(i);
                      await widget.onSave(proj);
                    },
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

class ProjectsMobileTab extends StatelessWidget {
  final List<StudioProject> projects;
  final String userEmail;
  final String cloudUrl;
  final String syncLabel;
  final Future<void> Function() onSyncNow;
  final void Function(StudioProject) onOpen;
  final Future<void> Function(String) onDelete;
  final VoidCallback onSignOut;

  const ProjectsMobileTab({
    super.key,
    required this.projects,
    required this.userEmail,
    required this.cloudUrl,
    required this.syncLabel,
    required this.onSyncNow,
    required this.onOpen,
    required this.onDelete,
    required this.onSignOut,
  });

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          color: const Color(0xFF111513),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(userEmail, style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(height: 4),
                Text('Cloud: $cloudUrl', style: const TextStyle(fontSize: 11, color: Colors.white60)),
                const SizedBox(height: 10),
                Row(
                  children: [
                    ElevatedButton.icon(
                      onPressed: onSyncNow,
                      icon: const Icon(Icons.sync, size: 16),
                      label: Text('Sync ($syncLabel)'),
                    ),
                    const SizedBox(width: 10),
                    TextButton(onPressed: onSignOut, child: const Text('Sign Out')),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        for (final p in projects)
          Card(
            color: const Color(0xFF111513),
            child: ListTile(
              title: Text(p.title),
              subtitle: Text('${p.species} · ${p.mode.toUpperCase()} · ${p.aspectRatio}'),
              onTap: () => onOpen(p),
              trailing: IconButton(icon: const Icon(Icons.delete_outline), onPressed: () => onDelete(p.id)),
            ),
          ),
      ],
    );
  }
}
