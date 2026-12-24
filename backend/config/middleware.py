"""Small middleware of the whole website."""


def api_noindex(get_response):
    """The API answers search engines may fetch to render a page (robots.txt: guides, events) are no results themselves."""

    def middleware(request):
        response = get_response(request)
        if request.path.startswith('/api/') and response.get('Content-Type', '').startswith('application/json'):
            response.headers.setdefault('X-Robots-Tag', 'noindex')
        return response

    return middleware
