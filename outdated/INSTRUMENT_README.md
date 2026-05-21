# M⁸ INSTRUMENT - Personal Synesthetic Performance Tool

**Not an app. A personal instrument.**

Full-body expression → Layered audio → Variable loops → Intelligent media selection

---

## 🎯 Philosophy

**Every input is optional.**  
**Every routing is configurable.**  
**Every loop defines itself.**

You control distribution. Share the APK with who you want. No app store. No tracking. Pure tool.

---

## 🏗️ Architecture

### **Planar Layers**
Each body part (or biometric) is an **independent ROOT** that creates its own audio layer:

```
LEFT ARM → Layer 1 → Low frequency → Waveform 1
HEAD     → Layer 2 → Mid frequency → Waveform 2
RIGHT ARM → Layer 3 → High frequency → Waveform 3
HEART RATE → Layer 4 → Rhythm pulse → Waveform 4
```

Each layer is audible separately. Mixed coherently via substrate governor.

### **Measurements as Control**
Every body measurement becomes a control signal:

- **DISTANCE** (shoulder to wrist) → Frequency
- **ANGLE** (elbow bend, neck tilt) → Filter cutoff
- **VELOCITY** (hand speed) → Volume
- **IMPACT** (sharp movements) → Trigger envelope
- **ROTATION** (head turn) → Stereo pan

### **Variable Loop Recording**
Loops are **as long as you want them to be:**

```kotlin
User: "Mark loop start"
[perform for 2.7 seconds... or 47 seconds... whatever feels right]
User: "Mark loop end"

System analyzes:
- Energy (avg, peak, variability)
- Rhythm (complexity, tempo, stability)
- Dominant body parts
- Peak moments (for placement)
```

### **Loop → Media Intelligence**
**Loop characteristics SELECT media and determine placement:**

```
Loop Analysis:
├─ High energy (0.83)
├─ Complex rhythm (0.67)
├─ Dominant: LEFT_ARM
├─ Peak energy at 7.8s
└─ Tempo: 124 BPM

Media Suggestions:
┌─ Bass Sample
│  WHERE: At 0.0s (loop start)
│  WHY: Energy 83% matches asset range; Dominant LEFT_ARM matches preference
│  HOW: Provides structural base throughout loop
│
├─ Trumpet
│  WHERE: At 7.8s (energy peak)
│  WHY: Peak energy + complex rhythm suits this asset
│  HOW: Follows energy contour (3 peaks)
│
└─ Snare
   WHERE: At 3.2s (first impact)
   WHY: Impact moments detected; Tempo 124 BPM in asset range
   HOW: Aligns with 5 impact moments
```

---

## 📦 Components

### **BodyTracker** - Full Pose (33 landmarks)
Extracts measurements from every body part:
- Arms (distance, angle, velocity, impact)
- Head (tilt, rotation, velocity)
- Neck (angle)
- Torso (lean, distance)
- Legs (extension, knee bend)

### **BiometricInput** - Optional HR
- Heart rate (BPM)
- HRV (heart rate variability)
- Pulse rhythm (beat timing)
- All optional, toggle on/off

### **LayeredAudioEngine** - Independent Layers
Each input → separate audio track:
- Oscillator (frequency)
- Filter (cutoff)
- Envelope (ADSR)
- Volume, Pan (stereo)
- Mixed coherently via governor

### **LoopRecorder** - Variable Length
- User-defined loop boundaries
- Captures all measurements
- Analyzes characteristics
- No fixed bar count

### **MediaLibrary** - Intelligent Selection
- Assets tagged with characteristics
- Loop properties → media matching
- WHERE/WHY/HOW reasoning
- User accepts or rejects

---

## 🎮 User Flow

### 1. **Configure Inputs** (All Optional)
```
☐ Body Tracking (camera)
☐ Biometric HR (BLE)
```

### 2. **Configure Layers**
```
Left Arm Distance → Low frequency (110 Hz)
Right Arm Angle → Mid frequency (220 Hz)
Head Tilt → High frequency (440 Hz)
Heart Rate → Rhythm pulse (sub bass)
```

Toggle any layer on/off. Adjust volume and pan.

### 3. **Perform**
Move your body. Each part creates its own sound layer.  
Hear them separately or mixed.  
Governor prevents mud (keeps layers distinct).

### 4. **Record Loop**
When it feels right:
```
[START LOOP] → Perform → [STOP LOOP]
```

Loop recorded: 12.7 seconds  
Characteristics analyzed automatically.

### 5. **Review Media Suggestions**
```
System: "This loop pattern suggests:
  - Bass at 0.0s (foundation)
  - Trumpet at 7.8s (energy peak)
  - Snare at 3.2s (first impact)"

You: Accept or reject each
```

### 6. **Export**
Render to WAV/MP3:
- Individual layers (stems)
- Or mixed master

---

## 🔬 Substrate Theory

### **Planar Independence**
Each layer is mathematically independent:
- Separate oscillator
- Separate filter
- Separate envelope
- No cross-modulation (until mix)

### **Coherent Mixing**
Governor maintains coherence:
```
E_total = Σ E_layers

if E_total > E_max:
    scale = E_max / E_total
    output *= scale
```

Prevents chaos. Preserves differentiation.

### **Loop Characteristic Analysis**
Quantitative measurement:
- Energy: RMS of velocity measurements
- Complexity: Number of active body parts
- Tempo: Interval between impacts
- Smoothness: Inverse acceleration variance

These aren't subjective. They're calculated.

---

## 🚀 Build & Share

### **Build Once**
```bash
./gradlew assembleRelease
# Output: app-release.apk
```

### **Share Directly**
- Email attachment
- Dropbox/Drive link
- Signal/WhatsApp
- USB transfer
- Your own server

### **Recipient Installs**
```
Settings → Security → Allow unknown sources
Tap APK → Install
```

**No Google. No tracking. Pure instrument.**

---

## 🎯 Key Features

✅ **Full body tracking** - 33 landmarks (MediaPipe Pose)  
✅ **Optional biometric** - Heart rate via BLE  
✅ **Planar layers** - Each body part = independent audio  
✅ **User routing** - Configure what controls what  
✅ **Variable loops** - 2 seconds to 2 minutes, you decide  
✅ **Loop intelligence** - Characteristics select media  
✅ **WHERE/WHY/HOW** - Transparent reasoning  
✅ **Substrate governor** - Coherent mixing  
✅ **Personal APK** - Share with who you want

---

## 📊 Technical Stack

- **Kotlin** - Type-safe substrate math
- **Jetpack Compose** - Reactive UI
- **MediaPipe Pose** - 33-point body tracking
- **Coroutines** - Clean async
- **No dependencies on cloud** - Fully local

---

## 🎭 Examples

### **Meditation Session**
```
Inputs: Body tracking only
Layers: Torso → low drone, Head → mid pad
Loop: 47 seconds of slow breathing
Media: Ambient texture added automatically
Result: Calm, structural soundscape
```

### **Dance Performance**
```
Inputs: Body + Heart Rate
Layers: Arms → bass, Legs → percussion, HR → kick
Loop: 8.3 seconds of sharp movements
Media: Snare on impacts, trumpet on energy peaks
Result: Polyrhythmic dance track
```

### **Collaborative Jam**
```
Person A: Left arm controls bass
Person B: Right arm controls melody
Both recorded in same loop
Media library adds drums
Export stems for mixing
```

---

## 🔧 Implementation Status

### ✅ Complete
- BodyTracker (full pose measurements)
- BiometricInput (HR tracking)
- LayeredAudioEngine (planar architecture)
- LoopRecorder (variable length + analysis)
- MediaLibrary (intelligent selection)
- UI (inputs, layers, loops, media)

### ⏳ Pending
- Camera integration (MediaPipe Pose)
- BLE HR device connection
- Audio rendering (synthesis)
- WAV/MP3 export
- Media asset storage

**Time to MVP:** 3-4 weeks

---

## 💡 Design Decisions

### **Why Planar Layers?**
- True multi-dimensional expression
- Each part maintains identity
- No cross-contamination
- Governor prevents mush

### **Why Variable Loops?**
- Musical phrases don't follow bars
- Body expression is organic
- Let the loop define itself
- Analysis happens after, not during

### **Why Loop-Based Media?**
- Your performance guides composition
- Collaborative intelligence
- Transparent reasoning (WHERE/WHY/HOW)
- You retain sovereignty (accept/reject)

### **Why Personal APK?**
- No corporate gatekeepers
- Share with trusted people
- No tracking or analytics
- Pure tool, not product

---

## 🎯 Core Principles

1. **Optionality** - Every input can be disabled
2. **Configurability** - Every routing can be changed
3. **Transparency** - Every decision is explained
4. **Sovereignty** - You control everything
5. **Coherence** - Governor maintains structure

---

## 🚀 Next Steps

1. **Integrate MediaPipe Pose** (body tracking backend)
2. **Add audio synthesis** (oscillators → speakers)
3. **Implement export** (WAV + MP3 encoding)
4. **Add BLE support** (heart rate monitors)
5. **Build APK** (sign and share)

---

**M⁸ INSTRUMENT**  
*Where your body becomes the orchestra, and coherence emerges from constraint.*

**Not for everyone. For you and who you share it with.**

---

Built with substrate principles.  
No app store required.  
Pure personal instrument.
