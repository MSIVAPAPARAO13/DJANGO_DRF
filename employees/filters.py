import django_filters
from employees.models import Employee

class EmployeeFilter(django_filters.FilterSet):

    employee_name = django_filters.CharFilter(
        field_name='employee_name',
        lookup_expr='icontains'
    )

    designation = django_filters.CharFilter(
        field_name='designation',
        lookup_expr='icontains'
    )
    id_min = django_filters.NumberFilter(field_name='id', lookup_expr='gte')
    id_max = django_filters.NumberFilter(field_name='id', lookup_expr='lte')

    class Meta:
        model = Employee
        fields = ['employee_name', 'designation', 'id_min', 'id_max']
        
        