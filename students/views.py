from django.shortcuts import render
from django.views.decorators.csrf import ensure_csrf_cookie


@ensure_csrf_cookie
def dashboard(request, initial_section='overview'):
    """Render the main Django DRF frontend workspace."""
    return render(request, 'index.html', {'initial_section': initial_section})


def students(request):
    """Render the frontend workspace focused on the Students directory."""
    return dashboard(request, initial_section='students')