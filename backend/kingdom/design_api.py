"""/api/design/ – the look of the website: GET for everyone, PUT {"design": "fjord"} for the superadmin (/design)."""

from django.db import transaction
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from . import design_file
from .manage_api import IsSuperuser
from .models import DESIGNS, SiteSettings


class DesignSerializer(serializers.Serializer):
    design = serializers.ChoiceField(choices=DESIGNS)


@never_cache
@api_view(['GET', 'PUT'])
def design(request):
    if request.method == 'PUT':
        if not IsSuperuser().has_permission(request, None):
            raise PermissionDenied
        data = DesignSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        # a file that cannot be written rolls the row back: the database and the pages never disagree
        with transaction.atomic():
            SiteSettings.objects.update_or_create(pk=1, defaults=data.validated_data)
            design_file.write()
    return Response({'design': SiteSettings.current_design()})
