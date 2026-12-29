import groovy.json.JsonOutput
import groovy.json.JsonSlurper

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val webRootDir = rootProject.projectDir.parentFile
val versionJsonFile = File(webRootDir, "version.json")
val parsedMeta: Map<String, Any> = if (versionJsonFile.exists()) {
    @Suppress("UNCHECKED_CAST")
    JsonSlurper().parse(versionJsonFile) as Map<String, Any>
} else {
    mapOf("version" to "1.0.0", "versionCode" to 1, "githubRepo" to "")
}

val resolvedVersionName = (project.findProperty("appVersionName") as String?)?.takeIf { it.isNotBlank() }
    ?: (parsedMeta["version"]?.toString() ?: "1.0.0")
val resolvedVersionCode = (project.findProperty("appVersionCode") as String?)?.toIntOrNull()
    ?: (parsedMeta["versionCode"]?.toString()?.toIntOrNull() ?: 1)
val resolvedGithubRepo = (project.findProperty("githubRepo") as String?)?.trim()
    ?: (parsedMeta["githubRepo"]?.toString()?.trim() ?: "")

val keystorePath = System.getenv("KEYSTORE_FILE") ?: (project.findProperty("keystoreFile") as String?) ?: ""
val keystorePassword = System.getenv("KEYSTORE_PASSWORD") ?: (project.findProperty("keystorePassword") as String?) ?: ""
val keyAliasValue = System.getenv("KEY_ALIAS") ?: (project.findProperty("keyAlias") as String?) ?: ""
val keyPasswordValue = System.getenv("KEY_PASSWORD") ?: (project.findProperty("keyPassword") as String?) ?: ""
val hasReleaseKeystore = keystorePath.isNotBlank() && File(keystorePath).exists() && keystorePassword.isNotBlank() && keyAliasValue.isNotBlank()

android {
    namespace = "com.miguel.estudoxadrez"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.miguel.estudoxadrez"
        minSdk = 26
        targetSdk = 34
        versionCode = resolvedVersionCode
        versionName = resolvedVersionName
    }

    signingConfigs {
        if (hasReleaseKeystore) {
            create("release") {
                storeFile = File(keystorePath)
                storePassword = keystorePassword
                keyAlias = keyAliasValue
                keyPassword = keyPasswordValue.ifBlank { keystorePassword }
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            signingConfig = if (hasReleaseKeystore) {
                signingConfigs.getByName("release")
            } else {
                signingConfigs.getByName("debug")
            }
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }
}

val syncWebAssets by tasks.registering {
    description = "Copia o aplicativo web completo para assets/www (100% offline no APK)."
    doLast {
        val targetDir = file("src/main/assets/www")
        delete(targetDir)
        targetDir.mkdirs()

        copy {
            from(webRootDir)
            include(
                "index.html",
                "manifest.webmanifest",
                "version.json",
                "css/**",
                "js/**",
                "img/**",
                "vendor/**"
            )
            into(targetDir)
        }

        // Injeta versao, build e repositorio GitHub automaticamente no version.json empacotado
        val packagedVersionFile = File(targetDir, "version.json")
        val updatedMeta = LinkedHashMap<String, Any>()
        updatedMeta["appName"] = parsedMeta["appName"]?.toString() ?: "Escaque"
        updatedMeta["version"] = resolvedVersionName
        updatedMeta["versionCode"] = resolvedVersionCode
        updatedMeta["githubRepo"] = resolvedGithubRepo
        updatedMeta["releaseNotes"] = parsedMeta["releaseNotes"]?.toString() ?: ""
        packagedVersionFile.writeText(JsonOutput.prettyPrint(JsonOutput.toJson(updatedMeta)), Charsets.UTF_8)
    }
}

tasks.named("preBuild") {
    dependsOn(syncWebAssets)
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.1")
    implementation("androidx.webkit:webkit:1.11.0")
}
