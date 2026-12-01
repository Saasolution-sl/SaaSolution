plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// The player page this app shows. Override per build:  ./gradlew assembleRelease -PmnPlayerUrl=https://saasolution.es/media-network-player/index.html
val mnPlayerUrl: String = (project.findProperty("mnPlayerUrl") as String?) ?: "https://saasolution.es/media-network-player/index.html"

android {
    namespace = "es.saasolution.mediaplayer"
    compileSdk = 34

    defaultConfig {
        applicationId = "es.saasolution.mediaplayer"
        minSdk = 24            // Android 7.0+: needed for a reasonably current Chromium WebView on TVs
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
        buildConfigField("String", "PLAYER_URL", "\"$mnPlayerUrl\"")
    }
    buildFeatures { buildConfig = true }
    buildTypes {
        release { isMinifyEnabled = false }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
}
