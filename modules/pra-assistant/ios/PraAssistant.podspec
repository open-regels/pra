Pod::Spec.new do |s|
  s.name           = 'PraAssistant'
  s.version        = '0.1.0'
  s.license        = 'EUPL-1.2'
  s.summary        = 'On-device models for the PRA assistant'
  s.description    = 'Bridges Apple Foundation Models (on-device only) and the sentence model (Core ML) that recognises questions.'
  s.author         = 'open-regels'
  s.homepage       = 'https://github.com/open-regels/pra'
  s.platforms      = {
    :ios => '16.4',
    :tvos => '16.4'
  }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
  # The sentence model, compiled by scripts/intent-model/build.py.
  s.resource_bundles = { 'PraAssistantModels' => ['models/IntentModel.mlmodelc'] }
end
