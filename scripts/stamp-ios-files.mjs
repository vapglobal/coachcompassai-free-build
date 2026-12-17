/** CI-only: make exported documents and playbooks available in Files, declare own-file access, and declare Face ID use. */
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const info = 'ios/App/App/Info.plist';
for (const key of ['UIFileSharingEnabled', 'LSSupportsOpeningDocumentsInPlace']) {
  try { execFileSync('/usr/libexec/PlistBuddy', ['-c', `Add :${key} bool true`, info], { stdio: 'pipe' }); }
  catch { execFileSync('/usr/libexec/PlistBuddy', ['-c', `Set :${key} true`, info], { stdio: 'pipe' }); }
}
// Face ID sign-in and quick unlock (@capgo/capacitor-native-biometric). iOS terminates an app that
// asks for Face ID without this key, so the build fails here if it did not land.
const faceIdReason = 'Use Face ID to sign in quickly on the sideline.';
// plutil -replace adds the key or overwrites it, and takes the sentence as one argument (no quoting rules).
execFileSync('plutil', ['-replace', 'NSFaceIDUsageDescription', '-string', faceIdReason, info], { stdio: 'inherit' });
const stampedReason = execFileSync('/usr/libexec/PlistBuddy', ['-c', 'Print :NSFaceIDUsageDescription', info], { encoding: 'utf8' }).trim();
if (stampedReason !== faceIdReason) throw new Error(`NSFaceIDUsageDescription not stamped (found: ${stampedReason})`);
console.log(`NSFaceIDUsageDescription = ${stampedReason}`);
// Stopwatch and camera: the web view asks for the camera, the microphone and (only when the coach turns
// on "Tag location") the location. Game Day "Record my voice" asks for the microphone too.
// iOS terminates an app that asks without these sentences.
const usageReasons = {
  NSCameraUsageDescription: 'Film a timed run so the clock is on the video for your team.',
  NSMicrophoneUsageDescription: 'Record your voice during a game when you tap Record my voice, or sound with a timed run.',
  NSLocationWhenInUseUsageDescription: 'Tag a timed result with the field it was run on, only when you turn on Tag location.',
};
for (const [key, reason] of Object.entries(usageReasons)) {
  execFileSync('plutil', ['-replace', key, '-string', reason, info], { stdio: 'inherit' });
  const found = execFileSync('/usr/libexec/PlistBuddy', ['-c', `Print :${key}`, info], { encoding: 'utf8' }).trim();
  if (found !== reason) throw new Error(`${key} not stamped (found: ${found})`);
  console.log(`${key} = ${found}`);
}
writeFileSync('ios/App/App/PrivacyInfo.xcprivacy', `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>NSPrivacyAccessedAPITypes</key><array><dict>
<key>NSPrivacyAccessedAPIType</key><string>NSPrivacyAccessedAPICategoryFileTimestamp</string>
<key>NSPrivacyAccessedAPITypeReasons</key><array><string>C617.1</string></array>
</dict></array></dict></plist>
`);
execFileSync('ruby', ['-rxcodeproj', '-e', `
project = Xcodeproj::Project.open('ios/App/App.xcodeproj')
target = project.targets.find { |t| t.name == 'App' } or abort('App target missing')
group = project.main_group.find_subpath('App', false) or abort('App group missing')
file = group.files.find { |f| f.path == 'PrivacyInfo.xcprivacy' } || group.new_file('PrivacyInfo.xcprivacy')
target.resources_build_phase.add_file_reference(file, true)
project.save
`], { stdio: 'inherit' });
execFileSync('plutil', ['-lint', info, 'ios/App/App/PrivacyInfo.xcprivacy'], { stdio: 'inherit' });
