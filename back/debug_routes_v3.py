try:
    from app import create_app
    app = create_app()
    with open('routes_dump.txt', 'w') as f:
        for rule in app.url_map.iter_rules():
            f.write(str(rule) + '\n')
except Exception as e:
    with open('routes_dump.txt', 'w') as f:
        f.write(str(e))
