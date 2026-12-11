# Adds the validated GoogleService-Info.plist to the App target's bundle resources (CI only).
require 'xcodeproj'
project = Xcodeproj::Project.open('ios/App/App.xcodeproj')
target = project.targets.find { |t| t.name == 'App' } or abort('App target not found')
group = project.main_group.find_subpath('App', false) or abort('App group not found')
unless group.files.any? { |f| f.path == 'GoogleService-Info.plist' }
  ref = group.new_reference('GoogleService-Info.plist')
  target.add_resources([ref])
  project.save
end
puts 'GoogleService-Info.plist is in the App bundle resources'
