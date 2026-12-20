export interface AndroidSdkFile {
  fileName: string;
  targetPath: string;
  language: 'kotlin' | 'xml' | 'gradle';
  description: string;
  content: string;
}

export const ANDROID_SDK_FILES: AndroidSdkFile[] = [
  {
    fileName: 'AndroidManifest.xml',
    targetPath: 'app/src/main/AndroidManifest.xml',
    language: 'xml',
    description:
      'Permissões nativas do Android SDK (sem WebView) para ler ROMs da pasta Downloads e qualquer pasta autorizada pelo usuário.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    <!-- Android 12 (API 32) e anteriores -->
    <uses-permission
        android:name="android.permission.READ_EXTERNAL_STORAGE"
        android:maxSdkVersion="32" />

    <!-- Android 11+ (API 30-35): leitura direta de Downloads/ROMs sem WebView (uso pessoal/sideload) -->
    <uses-permission
        android:name="android.permission.MANAGE_EXTERNAL_STORAGE"
        tools:ignore="ScopedStorage" />

    <!-- Notificações locais de campeonato (Android 13+) -->
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <application
        android:name=".ByteVortexApp"
        android:allowBackup="false"
        android:hardwareAccelerated="true"
        android:label="ByteVortex AI Gamer"
        android:requestLegacyExternalStorage="true"
        android:supportsRtl="true"
        android:theme="@style/Theme.ByteVortex">

        <activity
            android:name=".ByteVortexMainActivity"
            android:exported="true"
            android:screenOrientation="sensorLandscape"
            android:configChanges="orientation|screenSize|keyboardHidden|smallestScreenSize"
            android:theme="@style/Theme.ByteVortex">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
  },
  {
    fileName: 'ByteVortexRomScanner.kt',
    targetPath: 'app/src/main/java/com/bytevortex/rom/ByteVortexRomScanner.kt',
    language: 'kotlin',
    description:
      'Leitor nativo recursivo via Android SDK (SAF DocumentFile + acesso direto a Environment.DIRECTORY_DOWNLOADS), cálculo real de CRC32/SHA-1 e zero WebView.',
    content: `package com.bytevortex.rom

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.ParcelFileDescriptor
import androidx.documentfile.provider.DocumentFile
import java.io.File
import java.io.InputStream
import java.security.MessageDigest
import java.util.Locale
import java.util.zip.CRC32

enum class RetroSystem(val extensions: Set<String>, val defaultCore: String) {
    SNES(setOf("sfc", "smc", "fig", "swc"), "Snes9x"),
    MEGADRIVE(setOf("md", "gen", "smd", "bin"), "Genesis Plus GX"),
    GBA(setOf("gba"), "mGBA"),
    ARCADE(setOf("zip", "7z"), "FinalBurn Neo"),
    NES(setOf("nes", "fds", "unf"), "FCEUmm"),
    GAMEBOY(setOf("gb", "gbc"), "Gambatte"),
    MASTERSYSTEM(setOf("sms", "sg"), "Genesis Plus GX");

    companion object {
        fun fromFileName(name: String): RetroSystem? {
            val ext = name.substringAfterLast('.', "").lowercase(Locale.ROOT)
            if (ext.isEmpty()) return null
            return entries.firstOrNull { ext in it.extensions }
        }
    }
}

data class ScannedRom(
    val id: String,
    val fileName: String,
    val uriOrPath: String,
    val isContentUri: Boolean,
    val system: RetroSystem,
    val sizeBytes: Long,
    val crc32: String,
    val sha1: String,
    val isBios: Boolean,
    val recommendedCore: String
)

object ByteVortexRomScanner {

    private val KNOWN_BIOS = setOf(
        "neogeo.zip",
        "gba_bios.bin",
        "bios_u.sms",
        "bios_e.sms",
        "bios_j.sms",
        "gb_bios.bin",
        "gbc_bios.bin",
        "pgm.zip"
    )

    fun hasAllFilesAccess(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Environment.isExternalStorageManager()
        } else {
            true
        }
    }

    /**
     * Salva permissão permanente no Android SDK para a pasta escolhida (ex.: Downloads ou ROMs).
     * Não utiliza WebView nem navegador.
     */
    fun persistTreePermission(context: Context, treeUri: Uri) {
        val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION
        context.contentResolver.takePersistableUriPermission(treeUri, flags)
        context.getSharedPreferences("bytevortex_storage", Context.MODE_PRIVATE)
            .edit()
            .putString("rom_tree_uri", treeUri.toString())
            .apply()
    }

    fun getSavedTreeUri(context: Context): Uri? {
        val raw = context.getSharedPreferences("bytevortex_storage", Context.MODE_PRIVATE)
            .getString("rom_tree_uri", null) ?: return null
        return Uri.parse(raw)
    }

    /**
     * Varre recursivamente uma pasta autorizada via Storage Access Framework (SAF).
     * Compatível com Android 7 até Android 15 (SDK 24-35).
     */
    fun scanDocumentTree(context: Context, treeUri: Uri): List<ScannedRom> {
        val root = DocumentFile.fromTreeUri(context, treeUri) ?: return emptyList()
        val results = mutableListOf<ScannedRom>()
        walkDocumentFile(context, root, results)
        return results.sortedBy { it.fileName.lowercase(Locale.ROOT) }
    }

    /**
     * Varredura direta na pasta Downloads do dispositivo quando MANAGE_EXTERNAL_STORAGE está ativo.
     * Lê todas as ROMs baixadas pelo Google/navegador diretamente pelo sistema de arquivos Android.
     */
    fun scanDownloadsDirectoryDirect(): List<ScannedRom> {
        if (!hasAllFilesAccess()) return emptyList()
        val downloadsDir = Environment.getExternalStoragePublicDirectory(
            Environment.DIRECTORY_DOWNLOADS
        ) ?: return emptyList()
        if (!downloadsDir.exists() || !downloadsDir.isDirectory) return emptyList()

        val results = mutableListOf<ScannedRom>()
        downloadsDir.walkTopDown()
            .filter { it.isFile }
            .forEach { file ->
                val item = inspectLocalFile(file)
                if (item != null) results.add(item)
            }
        return results.sortedBy { it.fileName.lowercase(Locale.ROOT) }
    }

    /**
     * Entrega o FileDescriptor nativo direto para o núcleo C++/JNI (sem copiar nem abrir WebView).
     */
    fun openNativeFd(context: Context, rom: ScannedRom): ParcelFileDescriptor? {
        return if (rom.isContentUri) {
            context.contentResolver.openFileDescriptor(Uri.parse(rom.uriOrPath), "r")
        } else {
            val file = File(rom.uriOrPath)
            if (file.exists()) {
                ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
            } else {
                null
            }
        }
    }

    private fun walkDocumentFile(
        context: Context,
        node: DocumentFile,
        output: MutableList<ScannedRom>
    ) {
        if (node.isDirectory) {
            node.listFiles().forEach { child -> walkDocumentFile(context, child, output) }
            return
        }
        val name = node.name ?: return
        val system = RetroSystem.fromFileName(name) ?: return
        val lower = name.lowercase(Locale.ROOT)
        val isBios = lower in KNOWN_BIOS

        val (crc, sha1) = context.contentResolver.openInputStream(node.uri)
            ?.use { computeHashes(it) } ?: return

        output.add(
            ScannedRom(
                id = "\${crc}_\${node.length()}",
                fileName = name,
                uriOrPath = node.uri.toString(),
                isContentUri = true,
                system = system,
                sizeBytes = node.length(),
                crc32 = crc,
                sha1 = sha1,
                isBios = isBios,
                recommendedCore = resolveCore(lower, system)
            )
        )
    }

    private fun inspectLocalFile(file: File): ScannedRom? {
        val system = RetroSystem.fromFileName(file.name) ?: return null
        val lower = file.name.lowercase(Locale.ROOT)
        val (crc, sha1) = file.inputStream().use { computeHashes(it) }
        return ScannedRom(
            id = "\${crc}_\${file.length()}",
            fileName = file.name,
            uriOrPath = file.absolutePath,
            isContentUri = false,
            system = system,
            sizeBytes = file.length(),
            crc32 = crc,
            sha1 = sha1,
            isBios = lower in KNOWN_BIOS,
            recommendedCore = resolveCore(lower, system)
        )
    }

    private fun resolveCore(lowerName: String, system: RetroSystem): String {
        if (system != RetroSystem.ARCADE) return system.defaultCore
        return when {
            lowerName.contains("kof2002") || lowerName.contains("kf2k2") -> "FinalBurn Neo"
            lowerName.contains("mslug") -> "FinalBurn Neo"
            else -> "MAME 2003 Plus"
        }
    }

    private fun computeHashes(input: InputStream): Pair<String, String> {
        val crc = CRC32()
        val sha = MessageDigest.getInstance("SHA-1")
        val buffer = ByteArray(64 * 1024)
        var read: Int
        while (input.read(buffer).also { read = it } != -1) {
            crc.update(buffer, 0, read)
            sha.update(buffer, 0, read)
        }
        val crcHex = String.format(Locale.ROOT, "%08X", crc.value)
        val shaHex = sha.digest().joinToString("") { "%02X".format(it) }
        return crcHex to shaHex
    }
}
`,
  },
  {
    fileName: 'ByteVortexMainActivity.kt',
    targetPath: 'app/src/main/java/com/bytevortex/ByteVortexMainActivity.kt',
    language: 'kotlin',
    description:
      'Activity nativa em Jetpack Compose (100% sem WebView) que solicita acesso às pastas do Android e exibe exclusivamente as ROMs reais do aparelho.',
    content: `package com.bytevortex

import android.content.Intent
import android.content.pm.ActivityInfo
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.bytevortex.rom.ByteVortexRomScanner
import com.bytevortex.rom.RetroSystem
import com.bytevortex.rom.ScannedRom
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class ByteVortexMainActivity : ComponentActivity() {
    private val connectedPadName = mutableStateOf<String?>(null)
    private val lastPadInput = mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Abre automaticamente na horizontal e em tela cheia imersiva
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        enableImmersiveFullscreen(true)

        setContent {
            ByteVortexNativeApp(
                connectedPadName = connectedPadName.value,
                lastPadInput = lastPadInput.value,
                onToggleFullscreen = { enable -> enableImmersiveFullscreen(enable) }
            )
        }
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val isGamepad =
            (event.source and InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD ||
                (event.source and InputDevice.SOURCE_DPAD) == InputDevice.SOURCE_DPAD ||
                (event.source and InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK
        if (isGamepad) {
            connectedPadName.value = event.device?.name ?: "Controle Bluetooth"
            val label = KeyEvent.keyCodeToString(event.keyCode)
            if (event.action == KeyEvent.ACTION_DOWN) {
                lastPadInput.value = label
                // Encaminhar para o núcleo Libretro JNI: NativeCoreBridge.sendKey(event.keyCode, true)
            } else if (event.action == KeyEvent.ACTION_UP) {
                // Encaminhar para o núcleo Libretro JNI: NativeCoreBridge.sendKey(event.keyCode, false)
            }
            return true
        }
        return super.dispatchKeyEvent(event)
    }

    override fun dispatchGenericMotionEvent(event: MotionEvent): Boolean {
        val isJoystick = (event.source and InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK
        if (isJoystick && event.action == MotionEvent.ACTION_MOVE) {
            connectedPadName.value = event.device?.name ?: "Controle Bluetooth"
            val lx = event.getAxisValue(MotionEvent.AXIS_X)
            val ly = event.getAxisValue(MotionEvent.AXIS_Y)
            val hatX = event.getAxisValue(MotionEvent.AXIS_HAT_X)
            val hatY = event.getAxisValue(MotionEvent.AXIS_HAT_Y)
            // Encaminhar eixos para o núcleo Libretro JNI (qualquer controle Bluetooth/HID)
            if (kotlin.math.abs(lx) > 0.3f || kotlin.math.abs(ly) > 0.3f || hatX != 0f || hatY != 0f) {
                lastPadInput.value = "ANALOG/HAT"
            }
            return true
        }
        return super.dispatchGenericMotionEvent(event)
    }

    private fun enableImmersiveFullscreen(enabled: Boolean) {
        WindowCompat.setDecorFitsSystemWindows(window, !enabled)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        if (enabled) {
            controller.hide(WindowInsetsCompat.Type.systemBars())
            controller.systemBarsBehavior =
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        } else {
            controller.show(WindowInsetsCompat.Type.systemBars())
        }
    }
}

@Composable
fun ByteVortexNativeApp(
    connectedPadName: String?,
    lastPadInput: String?,
    onToggleFullscreen: (Boolean) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var roms by remember { mutableStateOf<List<ScannedRom>>(emptyList()) }
    var activeRom by remember { mutableStateOf<ScannedRom?>(null) }
    var isFullscreen by remember { mutableStateOf(true) }
    var isScanning by remember { mutableStateOf(false) }
    var statusText by remember { mutableStateOf("Nenhuma ROM de exemplo. Conecte sua pasta Downloads.") }

    // 1. Seletor nativo Android SDK (SAF) — sem WebView
    val folderPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { uri: Uri? ->
        if (uri != null) {
            ByteVortexRomScanner.persistTreePermission(context, uri)
            scope.launch {
                isScanning = true
                statusText = "Lendo pasta autorizada..."
                val found = withContext(Dispatchers.IO) {
                    ByteVortexRomScanner.scanDocumentTree(context, uri)
                }
                roms = found
                statusText = "\${found.size} arquivo(s) encontrado(s) no armazenamento Android."
                isScanning = false
            }
        }
    }

    LaunchedEffect(Unit) {
        val savedUri = ByteVortexRomScanner.getSavedTreeUri(context)
        if (savedUri != null) {
            isScanning = true
            roms = withContext(Dispatchers.IO) {
                ByteVortexRomScanner.scanDocumentTree(context, savedUri)
            }
            statusText = "\${roms.size} ROM(s) carregada(s) da pasta salva."
            isScanning = false
        } else if (ByteVortexRomScanner.hasAllFilesAccess()) {
            isScanning = true
            roms = withContext(Dispatchers.IO) {
                ByteVortexRomScanner.scanDownloadsDirectoryDirect()
            }
            statusText = "\${roms.size} ROM(s) detectada(s) em Downloads."
            isScanning = false
        }
    }

    val opened = activeRom
    if (opened != null) {
        ByteVortexFullscreenRomScreen(
            rom = opened,
            connectedPadName = connectedPadName,
            lastPadInput = lastPadInput,
            isFullscreen = isFullscreen,
            onToggleFullscreen = {
                isFullscreen = !isFullscreen
                onToggleFullscreen(isFullscreen)
            },
            onClose = { activeRom = null }
        )
        return
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF050807))
            .padding(20.dp)
    ) {
        Text("ByteVortex AI Gamer (Nativo · Horizontal · Sem WebView)", color = Color(0xFF39FF14))
        Spacer(Modifier.height(6.dp))
        Text(statusText, color = Color(0xFF9BB3A5))
        Spacer(Modifier.height(14.dp))

        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Button(
                onClick = { folderPicker.launch(null) },
                enabled = !isScanning
            ) {
                Text("Selecionar Pasta ROMs / Downloads")
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && !ByteVortexRomScanner.hasAllFilesAccess()) {
                OutlinedButton(
                    onClick = {
                        val intent = Intent(
                            Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                            Uri.parse("package:\${context.packageName}")
                        )
                        context.startActivity(intent)
                    }
                ) {
                    Text("Permitir Ler Downloads")
                }
            }
        }

        Spacer(Modifier.height(16.dp))

        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(roms, key = { it.id }) { rom ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFF0B110E), RoundedCornerShape(10.dp))
                        .clickable { activeRom = rom }
                        .padding(14.dp)
                ) {
                    Text(rom.fileName, color = Color.White)
                    Text(
                        "\${rom.system.name} · \${rom.recommendedCore} · CRC32 \${rom.crc32}",
                        color = Color(0xFF39FF14),
                        fontSize = 12.sp
                    )
                }
            }
        }
    }
}

@Composable
fun ByteVortexFullscreenRomScreen(
    rom: ScannedRom,
    connectedPadName: String?,
    lastPadInput: String?,
    isFullscreen: Boolean,
    onToggleFullscreen: () -> Unit,
    onClose: () -> Unit
) {
    val nativeAspect = when (rom.system) {
        RetroSystem.GBA -> 3f / 2f
        RetroSystem.GAMEBOY -> 10f / 9f
        else -> 4f / 3f
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF050807))
            .padding(12.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        // Barra superior com status Bluetooth e botão Tela Cheia
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text("\${rom.fileName} · \${rom.recommendedCore}", color = Color(0xFF39FF14))
                if (connectedPadName != null) {
                    Text(
                        "BT: \$connectedPadName \${lastPadInput?.let { "· \$it" } ?: ""}",
                        color = Color(0xFF9BB3A5),
                        fontSize = 11.sp
                    )
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = onToggleFullscreen) {
                    Text(if (isFullscreen) "Sair Tela Cheia" else "Tela Cheia")
                }
                OutlinedButton(onClick = onClose) {
                    Text("Fechar")
                }
            }
        }

        // Viewport central com proporção nativa exata (sem cortes em tela pequena ou cheia)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .background(Color.Black),
            contentAlignment = Alignment.Center
        ) {
            Box(
                modifier = Modifier
                    .fillMaxHeight()
                    .aspectRatio(nativeAspect, matchHeightConstraintsFirst = true)
                    .background(Color(0xFF050807))
                    .border(1.dp, Color(0xFF1E3327))
            )
        }

        // Controle grande estilo DS4 para dedos grandes (L1/L2, R1/R2, D-Pad e △ ○ ✕ □)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Bottom
        ) {
            // Esquerda: Ombros + D-Pad grande (64.dp)
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    LargeShoulderButton("L2")
                    LargeShoulderButton("L1")
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    LargePadButton("▲")
                    Row(horizontalArrangement = Arrangement.spacedBy(42.dp)) {
                        LargePadButton("◀")
                        LargePadButton("▶")
                    }
                    LargePadButton("▼")
                }
            }

            // Centro: SHARE / OPTIONS
            Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                LargeShoulderButton("SHARE")
                LargeShoulderButton("OPTIONS")
            }

            // Direita: Ombros + △ ○ ✕ □ grandes (66.dp)
            Column(
                horizontalAlignment = Alignment.End,
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    LargeShoulderButton("R1")
                    LargeShoulderButton("R2")
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    LargeFaceButton("△", Color(0xFF39FF14))
                    Row(horizontalArrangement = Arrangement.spacedBy(46.dp)) {
                        LargeFaceButton("□", Color(0xFFF472B6))
                        LargeFaceButton("○", Color(0xFFFF5F56))
                    }
                    LargeFaceButton("✕", Color(0xFF4DA6FF))
                }
            }
        }
    }
}

@Composable
private fun LargeShoulderButton(label: String) {
    Box(
        modifier = Modifier
            .height(48.dp)
            .widthIn(min = 78.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(Color(0xFF101814))
            .border(2.dp, Color(0xFF2B4336), RoundedCornerShape(10.dp))
            .padding(horizontal = 14.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(label, color = Color.White, fontSize = 14.sp)
    }
}

@Composable
private fun LargePadButton(label: String) {
    Box(
        modifier = Modifier
            .size(62.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(Color(0xFF121C16))
            .border(2.dp, Color(0xFF2D4739), RoundedCornerShape(12.dp)),
        contentAlignment = Alignment.Center
    ) {
        Text(label, color = Color.White, fontSize = 22.sp)
    }
}

@Composable
private fun LargeFaceButton(symbol: String, accent: Color) {
    Box(
        modifier = Modifier
            .size(66.dp)
            .clip(CircleShape)
            .background(Color(0xFF111915))
            .border(2.dp, accent, CircleShape),
        contentAlignment = Alignment.Center
    ) {
        Text(symbol, color = accent, fontSize = 28.sp)
    }
}
`,
  },
  {
    fileName: 'build.gradle.kts',
    targetPath: 'app/build.gradle.kts',
    language: 'gradle',
    description:
      'Configuração Gradle Android SDK 35 (minSdk 24) com Jetpack Compose e DocumentFile — sem nenhuma dependência de WebView.',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.bytevortex"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.bytevortex.aigamer"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        ndk {
            abiFilters += listOf("arm64-v8a", "armeabi-v7a")
        }
    }

    buildFeatures {
        compose = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-compose:1.10.0")
    implementation("androidx.documentfile:documentfile:1.0.1")
    implementation(platform("androidx.compose:compose-bom:2025.01.00"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
`,
  },
];
