try:
    from app import create_app
    app = create_app()
    rules = [str(rule) for rule in app.url_map.iter_rules()]
    print("Has /api/notifications?", '/api/notifications' in rules)
    print("Has /api/notifications/?", '/api/notifications/' in rules)
    print("All notification rules:", [r for r in rules if 'notifications' in r])
except Exception as e:
    import traceback
    traceback.print_exc()
