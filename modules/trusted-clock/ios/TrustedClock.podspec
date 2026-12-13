Pod::Spec.new do |s|
  s.name           = 'TrustedClock'
  s.version        = '1.0.0'
  s.summary        = 'Uptime clock for offline clock-in'
  s.description    = 'Exposes the monotonic uptime clock and boot session id to Schola Staff.'
  s.author         = 'Schola'
  s.homepage       = 'https://schola.com.ng'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
