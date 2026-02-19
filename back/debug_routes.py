try:
    from app import create_app
    app = create_app()
    rules = [str(rule) for rule in app.url_map.iter_rules()]
    notifications_rules = [r for r in rules if 'notifications' in r]
    print("Notification Rules Found:", notifications_rules)
except Exception as e:
    import traceback
    traceback.print_exc()
